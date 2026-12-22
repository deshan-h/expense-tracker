const PREFIX = 'et_cache_v1_';

export const readCache = (key, userId, fallback = null) => {
  if (!userId) return fallback;
  try {
    const raw = localStorage.getItem(`${PREFIX}${userId}_${key}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed?.data !== undefined ? parsed.data : fallback;
  } catch {
    return fallback;
  }
};

export const writeCache = (key, userId, data) => {
  if (!userId) return;
  try {
    localStorage.setItem(
      `${PREFIX}${userId}_${key}`,
      JSON.stringify({ ts: Date.now(), data })
    );
  } catch {
    // Ignore quota exceeded / private browsing errors
  }
};
