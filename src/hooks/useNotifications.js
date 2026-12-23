import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { getCycleStatus, toLocalDateStr } from '../utils/cycle';
import { showAppToast } from '../components/ui/AppToaster';

const STORAGE_PREFIX = 'et_notifications_v1_';
const MAX_NOTIFICATIONS = 50;
const MAX_SEEN_KEYS = 200;

const readStored = (userId) => {
  if (!userId) return { items: [], seenKeys: [] };
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return { items: [], seenKeys: [] };
    const parsed = JSON.parse(raw);
    return {
      items: Array.isArray(parsed?.items) ? parsed.items : [],
      seenKeys: Array.isArray(parsed?.seenKeys) ? parsed.seenKeys : [],
    };
  } catch {
    return { items: [], seenKeys: [] };
  }
};

const writeStored = (userId, items, seenKeys) => {
  if (!userId) return;
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${userId}`,
      JSON.stringify({
        items: items.slice(0, MAX_NOTIFICATIONS),
        seenKeys: seenKeys.slice(-MAX_SEEN_KEYS),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
};

export const useNotifications = ({
  user,
  templates = [],
  transactions = [],
  txLoading = false,
  formatLKR,
  onOpenAddModal,
  onQuickAddTemplate,
  onSelectTab,
}) => {
  const userId = user?.id || null;
  const [store, setStore] = useState(() => readStored(userId));
  const seenKeysRef = useRef(new Set(store.seenKeys));
  const prevUserIdRef = useRef(userId);

  // Sync storage when user changes
  useEffect(() => {
    if (prevUserIdRef.current !== userId) {
      prevUserIdRef.current = userId;
      const loaded = readStored(userId);
      seenKeysRef.current = new Set(loaded.seenKeys);
      setStore(loaded);
    }
  }, [userId]);

  // Persist updates
  useEffect(() => {
    if (userId) {
      writeStored(userId, store.items, store.seenKeys);
    }
  }, [userId, store]);

  const fmt = useCallback(
    (val) => {
      const abs = Math.abs(Number(val) || 0);
      if (formatLKR) return formatLKR(abs);
      return abs.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    },
    [formatLKR]
  );

  const pushNotification = useCallback(
    ({
      kind = 'info',
      title,
      message,
      dedupeKey = null,
      actionLabel = null,
      actionType = null,
      actionPayload = null,
      toastType = null,
      showToast = true,
      toastId = null,
      duration = 6000,
    }) => {
      if (!userId) return false;
      if (dedupeKey && seenKeysRef.current.has(dedupeKey)) {
        return false;
      }

      if (dedupeKey) {
        seenKeysRef.current.add(dedupeKey);
      }

      const item = {
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        kind,
        title,
        message,
        actionLabel,
        actionType,
        actionPayload,
        createdAt: new Date().toISOString(),
        read: false,
      };

      setStore((prev) => ({
        items: [item, ...prev.items].slice(0, MAX_NOTIFICATIONS),
        seenKeys: dedupeKey
          ? [...prev.seenKeys.filter((k) => k !== dedupeKey), dedupeKey].slice(-MAX_SEEN_KEYS)
          : prev.seenKeys,
      }));

      if (showToast) {
        const triggerAction = () => {
          if (actionType === 'open_add' && onOpenAddModal) {
            onOpenAddModal();
          } else if (actionType === 'quick_template' && actionPayload && onQuickAddTemplate) {
            onQuickAddTemplate(actionPayload);
          } else if (actionType === 'tab' && actionPayload && onSelectTab) {
            onSelectTab(actionPayload);
          }
        };

        showAppToast({
          id: toastId || dedupeKey || undefined,
          type: toastType || kind,
          title,
          message,
          actionLabel: actionLabel && actionType ? actionLabel : undefined,
          onAction: actionLabel && actionType ? triggerAction : undefined,
          duration,
        });
      }

      return true;
    },
    [userId, onOpenAddModal, onQuickAddTemplate, onSelectTab]
  );

  // 1) Cycle Complete / Ready to Spend Templates
  useEffect(() => {
    if (!userId || !Array.isArray(templates) || templates.length === 0) return;

    const readyTemplates = templates
      .filter((tpl) => tpl.trackCycle)
      .map((tpl) => ({ tpl, status: getCycleStatus(tpl) }))
      .filter(({ status }) => status?.isGoalReached);

    if (readyTemplates.length === 0) return;

    // Avoid spamming multiple overlapping toasts if several templates became ready at once
    const newReady = readyTemplates.filter(
      ({ tpl, status }) => !seenKeysRef.current.has(`cycle_ready:${tpl.id}:${status.nextDueDateStr}`)
    );

    newReady.forEach(({ tpl, status }, idx) => {
      const amountNote = tpl.amount ? ` · Rs. ${fmt(tpl.amount)}` : '';
      pushNotification({
        kind: 'cycle',
        title: `${tpl.name} is ready to spend`,
        message: `${status.cycle}-day cycle completed${amountNote}. You can expense now.`,
        dedupeKey: `cycle_ready:${tpl.id}:${status.nextDueDateStr}`,
        actionLabel: 'Add Expense',
        actionType: 'quick_template',
        actionPayload: {
          name: tpl.name,
          amount: tpl.amount,
          category: tpl.category,
          subcategory: tpl.subcategory,
          description: tpl.description || tpl.desc || tpl.name,
        },
        showToast: idx < 2,
        duration: 7000,
      });
    });

    if (newReady.length > 2) {
      showAppToast({
        type: 'cycle',
        title: `${newReady.length} templates ready to spend`,
        message: 'Check the Notifications bell to view all completed cycles.',
        actionLabel: 'Open Add',
        onAction: () => onOpenAddModal && onOpenAddModal(),
        duration: 7000,
      });
    }
  }, [userId, templates, fmt, pushNotification, onOpenAddModal]);

  // 2) Missed Expenses Reminder (yesterday had 0 expenses on next login, or today after 8 PM)
  useEffect(() => {
    if (!userId || txLoading || !Array.isArray(transactions) || transactions.length === 0) return;

    const checkMissedExpenses = () => {
      const now = new Date();
      const todayStr = toLocalDateStr(now);

      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = toLocalDateStr(yesterday);

      const expenseDays = new Set();
      transactions.forEach((t) => {
        if (t.type !== 'Expense' || !t.date) return;
        const d = new Date(t.date);
        if (!Number.isNaN(d.getTime())) {
          expenseDays.add(toLocalDateStr(d));
        }
      });

      if (!expenseDays.has(yesterdayStr)) {
        const yLabel = yesterday.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });
        pushNotification({
          kind: 'warning',
          title: 'No expenses logged yesterday',
          message: `You didn't record any expenses on ${yLabel}. Add them now if you missed any.`,
          dedupeKey: `missed_day:${yesterdayStr}`,
          actionLabel: 'Add Now',
          actionType: 'open_add',
          duration: 8000,
        });
      }

      if (now.getHours() >= 20 && !expenseDays.has(todayStr)) {
        const tLabel = now.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });
        pushNotification({
          kind: 'warning',
          title: 'No expenses logged today',
          message: `You haven't recorded any expenses yet for ${tLabel}.`,
          dedupeKey: `no_expense_today:${todayStr}`,
          actionLabel: 'Add Expense',
          actionType: 'open_add',
          duration: 8000,
        });
      }
    };

    checkMissedExpenses();
    const interval = setInterval(checkMissedExpenses, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [userId, txLoading, transactions, pushNotification]);

  // 3) Helper for Auto-Paid Schedules
  const notifyScheduleAutoPaid = useCallback(
    ({ schedule, count = 1, totalAmount = 0, isCompleted = false }) => {
      const label = schedule?.description || schedule?.category || 'Scheduled Expense';
      const qtyNote = count > 1 ? ` (${count} payments)` : '';
      const statusNote = isCompleted ? ' · Schedule completed' : ' · Next date updated';
      pushNotification({
        kind: 'schedule',
        title: `Auto-paid: ${label}`,
        message: `Rs. ${fmt(totalAmount)}${qtyNote} added to expenses${statusNote}.`,
        actionLabel: 'View',
        actionType: 'tab',
        actionPayload: 'schedules',
        duration: 6500,
      });
    },
    [fmt, pushNotification]
  );

  // 4) Helper for POS Sync (8:00 PM auto or manual when a real record is added)
  const notifyPOSSynced = useCallback(
    ({ amount = 0, count = 0, expenseCount = 0, isAuto = false, timestamp = null }) => {
      const sign = amount >= 0 ? '+' : '-';
      const expNote = expenseCount > 0 ? ` · ${expenseCount} shop exp` : '';
      pushNotification({
        kind: 'pos',
        toastType: amount >= 0 ? 'pos' : 'warning',
        toastId: 'sync',
        title: isAuto ? 'POS 8:00 PM Auto-Sync' : 'POS Sync Completed',
        message: `${sign}Rs. ${fmt(amount)} recorded (${count} sales${expNote}).`,
        dedupeKey: timestamp ? `pos_sync:${timestamp}` : null,
        actionLabel: 'View',
        actionType: 'tab',
        actionPayload: 'history',
        duration: 6500,
      });
    },
    [fmt, pushNotification]
  );

  const markAsRead = useCallback((id) => {
    setStore((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, read: true } : item)),
    }));
  }, []);

  const markAllRead = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.read ? item : { ...item, read: true })),
    }));
  }, []);

  const dismissNotification = useCallback((id) => {
    setStore((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  }, []);

  const clearAll = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      items: [],
    }));
  }, []);

  const unreadCount = useMemo(
    () => store.items.filter((item) => !item.read).length,
    [store.items]
  );

  return {
    notifications: store.items,
    unreadCount,
    pushNotification,
    notifyScheduleAutoPaid,
    notifyPOSSynced,
    markAsRead,
    markAllRead,
    dismissNotification,
    clearAll,
  };
};
