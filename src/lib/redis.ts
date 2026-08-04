// ============================================================
// In-Memory Cache (replaces Upstash Redis)
// ============================================================
// Simple Map-based cache for active inbox lookups.
// No external dependencies — zero config required.
// ============================================================

const cache = new Map<string, { value: string; expiresAt: number }>();

// Clean expired entries every 2 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt < now) {
      cache.delete(key);
    }
  }
}, 2 * 60 * 1000);

// ─── Active Inbox Cache ──────────────────────────────────────
export async function setActiveInbox(
  address: string,
  inboxId: string,
  ttlSeconds: number
): Promise<void> {
  cache.set(`inbox:${address}`, {
    value: inboxId,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export async function getActiveInbox(address: string): Promise<string | null> {
  const entry = cache.get(`inbox:${address}`);
  if (!entry || entry.expiresAt < Date.now()) {
    cache.delete(`inbox:${address}`);
    return null;
  }
  return entry.value;
}

export async function deleteActiveInbox(address: string): Promise<void> {
  cache.delete(`inbox:${address}`);
}

// ─── Stats Counter ───────────────────────────────────────────
export async function incrementStat(key: string): Promise<number> {
  const today = new Date().toISOString().split("T")[0];
  const cacheKey = `stat:${today}:${key}`;
  const entry = cache.get(cacheKey);
  const current = entry ? parseInt(entry.value, 10) : 0;
  const next = current + 1;
  cache.set(cacheKey, {
    value: String(next),
    expiresAt: Date.now() + 25 * 60 * 60 * 1000, // 25 hours
  });
  return next;
}

export default cache;
