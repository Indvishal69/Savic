// ============================================================
// Upstash Redis Client
// ============================================================
// Used for rate limiting, caching active inboxes, and TTL-based
// data structures. Connects via REST API (serverless-friendly).
// ============================================================

import { Redis } from "@upstash/redis";

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

// ─── Helper: Store active inbox reference in Redis ───────────
// Enables fast lookup of active inboxes without DB query.
export async function setActiveInbox(
  address: string,
  inboxId: string,
  ttlSeconds: number
): Promise<void> {
  await redis.set(`inbox:${address}`, inboxId, { ex: ttlSeconds });
}

export async function getActiveInbox(
  address: string
): Promise<string | null> {
  return redis.get<string>(`inbox:${address}`);
}

export async function deleteActiveInbox(address: string): Promise<void> {
  await redis.del(`inbox:${address}`);
}

// ─── Helper: Cache email list for an inbox ───────────────────
export async function cacheEmailList(
  inboxId: string,
  emails: unknown[],
  ttlSeconds = 10
): Promise<void> {
  await redis.set(`emails:${inboxId}`, JSON.stringify(emails), {
    ex: ttlSeconds,
  });
}

export async function getCachedEmailList(
  inboxId: string
): Promise<unknown[] | null> {
  const cached = await redis.get<string>(`emails:${inboxId}`);
  if (!cached) return null;
  try {
    return JSON.parse(cached);
  } catch {
    return null;
  }
}

// ─── Helper: Track stats counters ────────────────────────────
export async function incrementStat(key: string): Promise<number> {
  const today = new Date().toISOString().split("T")[0];
  return redis.incr(`stat:${today}:${key}`);
}

export default redis;
