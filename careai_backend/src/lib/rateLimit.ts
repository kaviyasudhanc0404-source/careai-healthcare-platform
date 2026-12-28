const hits = new Map<string, number[]>();

/**
 * Simple flood protection, kept in memory. Counts this call for `key` and returns true
 * once there have been more than `limit` calls within the last `minutes`.
 */
export function tooMany(key: string, limit: number, minutes: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((until) => until > now);
  if (recent.length >= limit) return true;
  hits.set(key, [...recent, now + minutes * 60_000]);
  return false;
}

/** Take back the last call counted for `key`, when it came to nothing */
export const uncount = (key: string) => hits.set(key, (hits.get(key) ?? []).slice(0, -1));

// Forget finished entries, so the map does not grow for ever
setInterval(() => {
  const now = Date.now();
  for (const [key, times] of hits) if (times.every((until) => until <= now)) hits.delete(key);
}, 10 * 60_000).unref();
