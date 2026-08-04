// ============================================================
// In-Memory Rate Limiter
// ============================================================
// Zero-dependency sliding window rate limiter.
// No Redis, no Upstash — just a Map in memory.
// Resets on server restart (which is fine for rate limiting).
// ============================================================

import crypto from "crypto";

interface RateLimitEntry {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitEntry>();

// Clean up old entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW || 60_000);
  for (const [key, entry] of rateLimitStore) {
    entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
    if (entry.timestamps.length === 0) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60 * 1000);

// ─── Rate Limit Check ────────────────────────────────────────
export function checkRateLimit(
  ip: string
): { success: boolean; limit: number; remaining: number; reset: number } {
  const limit = Number(process.env.RATE_LIMIT_MAX || 12);
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW || 60_000);
  const now = Date.now();

  const key = `rl:${ip}`;
  let entry = rateLimitStore.get(key);

  if (!entry) {
    entry = { timestamps: [] };
    rateLimitStore.set(key, entry);
  }

  // Remove timestamps outside the window
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);

  const remaining = Math.max(0, limit - entry.timestamps.length);

  if (entry.timestamps.length >= limit) {
    const oldestInWindow = entry.timestamps[0];
    const reset = oldestInWindow + windowMs;
    return { success: false, limit, remaining: 0, reset };
  }

  entry.timestamps.push(now);
  return { success: true, limit, remaining: remaining - 1, reset: now + windowMs };
}

// ─── Extract Client IP from Request ──────────────────────────
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp;
  return "127.0.0.1";
}

// ─── Hash IP for privacy ─────────────────────────────────────
export function hashIp(ip: string): string {
  return crypto
    .createHash("sha256")
    .update(ip + (process.env.NEXTAUTH_SECRET || "tempmail-salt"))
    .digest("hex")
    .slice(0, 16);
}
