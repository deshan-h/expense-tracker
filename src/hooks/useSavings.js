import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import toast from 'react-hot-toast';
import { playSuccessSound, playErrorSound } from '../utils/sounds';
import { readCache, writeCache } from '../utils/cache';

const formatSaving = (s) => {
  const isInitial =
    s.type === 'Initial' || (s.note && s.note.startsWith('[Initial Balance]'));
  return {
    ...s,
    amount: Number(s.amount) || 0,
    wallet_id: s.wallet_id || null,
    type: isInitial ? 'Initial' : s.type,
    description: s.note ? s.note.replace(/^\[Initial Balance\]\s*/, '') : '',
  };
};

const sortByDateDesc = (list) =>
  [...list].sort((a, b) => new Date(b.date) - new Date(a.date));

export const useSavings = (user) => {
  const userId = user?.id || null;
  const [savings, setSavings] = useState(() =>
    userId ? readCache('savings', userId, []) : []
  );
  const [loading, setLoading] = useState(() => {
    if (!userId) return true;
    return readCache('savings', userId, null) === null;
  });

  useEffect(() => {
    if (userId && !loading) {
      writeCache('savings', userId, savings);
    }
  }, [savings, userId, loading]);

  const fetchSavings = useCallback(async () => {
    if (!user) {
      setSavings([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('savings')
        .select('*')
        .order('date', { ascending: false });

      if (error) throw error;

      if (data) {
        const formatted = data.map(formatSaving);
        setSavings(formatted);
        writeCache('savings', user.id, formatted);
      }
    } catch (err) {
      console.error('Error fetching savings:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (userId) {
      const cached = readCache('savings', userId, null);
      if (cached !== null) {
        setSavings(cached);
        setLoading(false);
      }
    }
    fetchSavings();

    if (!user) return;

    // Incremental realtime patching directly from payload
    const channel = supabase
      .channel('savings-channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'savings' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setSavings((prev) => prev.filter((s) => s.id !== deletedId));
            }
            return;
          }

          if (payload.new) {
            const formatted = formatSaving(payload.new);
            setSavings((prev) => {
              const exists = prev.some((s) => s.id === formatted.id);
              const next = exists
                ? prev.map((s) => (s.id === formatted.id ? formatted : s))
                : [formatted, ...prev];
              return sortByDateDesc(next);
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, userId, fetchSavings]);

  const addSaving = useCallback(async (data) => {
    const tempId = `__temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const isInitial = data.type === 'Initial';
    const savingType = isInitial ? 'Deposit' : data.type || 'Deposit';
    const savingNote = isInitial
      ? `[Initial Balance] ${data.description || ''}`.trim()
      : data.description || '';
    const isoDate = new Date(data.date).toISOString();
    const walletId =
      data.wallet_id && data.wallet_id !== '__default_nsb_savings__' ? data.wallet_id : null;

    const optimistic = formatSaving({
      id: tempId,
      type: savingType,
      amount: parseFloat(data.amount),
      note: savingNote,
      date: isoDate,
      wallet_id: walletId,
    });

    setSavings((prev) => sortByDateDesc([optimistic, ...prev]));

    try {
      const payload = {
        type: savingType,
        amount: parseFloat(data.amount),
        note: savingNote,
        date: isoDate,
      };
      if (walletId) payload.wallet_id = walletId;

      const { data: inserted, error } = await supabase
        .from('savings')
        .insert([payload])
        .select()
        .single();

      if (error) throw error;

      if (inserted) {
        const formatted = formatSaving(inserted);
        setSavings((prev) => {
          const withoutDup = prev.filter((s) => s.id !== formatted.id);
          return sortByDateDesc(withoutDup.map((s) => (s.id === tempId ? formatted : s)));
        });
      }

      toast.success(`Wallet ${String(data.type || 'deposit').toLowerCase()} recorded!`);
      playSuccessSound();
      return true;
    } catch (error) {
      setSavings((prev) => prev.filter((s) => s.id !== tempId));
      console.error('Error adding wallet record:', error);
      toast.error(`Failed to record wallet ${String(data.type || 'entry').toLowerCase()}.`);
      playErrorSound();
      return false;
    }
  }, []);

  const deleteSaving = useCallback(async (id) => {
    let snapshot = null;
    setSavings((prev) => {
      snapshot = prev;
      return prev.filter((s) => s.id !== id);
    });

    try {
      const { error } = await supabase.from('savings').delete().eq('id', id);
      if (error) throw error;

      toast.success('Wallet record deleted.');
      playSuccessSound();
      return true;
    } catch (error) {
      if (snapshot) setSavings(snapshot);
      console.error('Error deleting saving:', error);
      toast.error('Failed to delete wallet record.');
      playErrorSound();
      return false;
    }
  }, []);

  const updateSaving = useCallback(async (id, updatedData) => {
    let snapshot = null;
    const isInitial = updatedData.type === 'Initial';
    const savingType = isInitial ? 'Deposit' : updatedData.type;
    const note = isInitial
      ? `[Initial Balance] ${updatedData.description || ''}`.trim()
      : updatedData.description || '';
    const isoDate = new Date(updatedData.date).toISOString();

    setSavings((prev) => {
      snapshot = prev;
      return sortByDateDesc(
        prev.map((s) =>
          s.id === id
            ? formatSaving({
                ...s,
                amount: parseFloat(updatedData.amount),
                note,
                date: isoDate,
                ...(savingType !== undefined ? { type: savingType } : {}),
                ...(updatedData.wallet_id && updatedData.wallet_id !== '__default_nsb_savings__'
                  ? { wallet_id: updatedData.wallet_id }
                  : {}),
              })
            : s
        )
      );
    });

    try {
      const dataToUpdate = {
        amount: parseFloat(updatedData.amount),
        note,
        date: isoDate,
      };
      if (savingType !== undefined) dataToUpdate.type = savingType;
      if (updatedData.wallet_id && updatedData.wallet_id !== '__default_nsb_savings__') {
        dataToUpdate.wallet_id = updatedData.wallet_id;
      }

      const { error } = await supabase.from('savings').update(dataToUpdate).eq('id', id);
      if (error) throw error;

      toast.success('Wallet record updated!');
      playSuccessSound();
      return true;
    } catch (error) {
      if (snapshot) setSavings(snapshot);
      console.error('Error updating saving:', error);
      toast.error('Failed to update wallet record.');
      playErrorSound();
      return false;
    }
  }, []);

  return { savings, loading, addSaving, deleteSaving, updateSaving };
};
