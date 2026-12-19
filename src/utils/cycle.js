const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Formats a Date object as local YYYY-MM-DD.
 */
export function toLocalDateStr(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses a YYYY-MM-DD string, ISO timestamp, or Date object into a local-midnight Date.
 * Avoids the UTC off-by-one shift caused by `new Date('YYYY-MM-DD')`.
 */
export function parseLocalDate(dateInput) {
  if (!dateInput) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }

  if (dateInput instanceof Date) {
    const copy = new Date(dateInput.getTime());
    copy.setHours(0, 0, 0, 0);
    return copy;
  }

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
      const [, y, m, d] = dateOnlyMatch;
      return new Date(Number(y), Number(m) - 1, Number(d));
    }

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      parsed.setHours(0, 0, 0, 0);
      return parsed;
    }
  }

  const fallback = new Date();
  fallback.setHours(0, 0, 0, 0);
  return fallback;
}

/**
 * Formats a YYYY-MM-DD string with short weekday, e.g. "Sat".
 */
export function getWeekdayShort(dateInput) {
  return parseLocalDate(dateInput).toLocaleDateString('en-US', { weekday: 'short' });
}

/**
 * Computes cycle tracking status for a template relative to a target/selected date (defaults to today).
 */
export function getCycleStatus(tpl, referenceDateInput = null) {
  if (!tpl || !tpl.trackCycle) return null;

  const cycle = Math.max(1, Number(tpl.cycleDays) || 30);
  const hasLastPaid = Boolean(tpl.lastPaidDate);

  const selectedDate = parseLocalDate(referenceDateInput);
  const selectedDateStr = toLocalDateStr(selectedDate);

  const lastPaidDate = hasLastPaid ? parseLocalDate(tpl.lastPaidDate) : selectedDate;
  const lastPaidDateStr = toLocalDateStr(lastPaidDate);

  const nextDueDate = new Date(lastPaidDate.getTime());
  nextDueDate.setDate(nextDueDate.getDate() + cycle);
  const nextDueDateStr = toLocalDateStr(nextDueDate);

  const diffTime = selectedDate.getTime() - lastPaidDate.getTime();
  const rawDaysPassed = Math.round(diffTime / MS_PER_DAY);
  const daysPassed = Math.max(0, rawDaysPassed);
  const daysLeft = cycle - rawDaysPassed;

  const isPastBeforeLastPaid = hasLastPaid && rawDaysPassed < 0;
  const isEarlyBreak = hasLastPaid && rawDaysPassed >= 0 && rawDaysPassed < cycle;
  const isGoalReached = rawDaysPassed >= cycle;
  const progressPct = isGoalReached
    ? 100
    : Math.min(100, Math.max(0, Math.round((daysPassed / cycle) * 100)));

  return {
    cycle,
    hasLastPaid,
    lastPaidDateStr,
    nextDueDateStr,
    selectedDateStr,
    rawDaysPassed,
    daysPassed,
    daysLeft,
    isEarlyBreak,
    isPastBeforeLastPaid,
    isGoalReached,
    progressPct,
    breakCount: Number(tpl.cycleBreakCount) || 0,
  };
}

/**
 * Finds the cycle-tracked expense template that applies to the current submission.
 * 1) Explicit selected template card (selectedTemplateId)
 * 2) Exact category + subcategory match for manual Expense entry
 */
export function findMatchingTrackedTemplate({
  templates = [],
  selectedTemplateId = null,
  type = 'Expense',
  category = '',
  subcategory = '',
  description = '',
}) {
  if (!templates || templates.length === 0) return null;

  if (selectedTemplateId) {
    const explicit = templates.find((t) => t.id === selectedTemplateId);
    return explicit?.trackCycle ? explicit : null;
  }

  if (type !== 'Expense' || !category) return null;

  const norm = (val) => (val || '').trim().toLowerCase();
  const targetCat = norm(category);
  const targetSub = norm(subcategory);
  const targetDesc = norm(description);

  const matches = templates.filter((t) => {
    if (!t.trackCycle) return false;
    if (norm(t.category) !== targetCat) return false;
    return norm(t.subcategory) === targetSub;
  });

  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  // If multiple tracked templates share the same category & subcategory,
  // prefer one whose name or description matches the entered description.
  if (targetDesc) {
    const byDesc = matches.find(
      (t) =>
        norm(t.name) === targetDesc ||
        norm(t.description) === targetDesc ||
        targetDesc.includes(norm(t.name))
    );
    if (byDesc) return byDesc;
  }

  // Fallback: prefer the most recently paid template with an active (unbroken) window.
  return [...matches].sort((a, b) => {
    const aTime = a.lastPaidDate ? parseLocalDate(a.lastPaidDate).getTime() : 0;
    const bTime = b.lastPaidDate ? parseLocalDate(b.lastPaidDate).getTime() : 0;
    return bTime - aTime;
  })[0];
}
