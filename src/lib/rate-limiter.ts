// ============================================================
// Rate Limiter (Upstash Redis + Sliding Window)
// ============================================================
// Implements a sliding window rate limiter using Upstash Redis.
// Limits: 12 requests per minute per IP (configurable via env).
// ============================================================

import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "./redis";
import { RATE_LIMIT_MAX, RATE_LIMIT_WINDOW } from "@/constants";

// ─── Sliding Window Rate Limiter ─────────────────────────────
const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(RATE_LIMIT_MAX, `${RATE_LIMIT_WINDOW} ms`),
  analytics: true,
  prefix: "ratelimit:tempmail",
});

export { ratelimit };

// ─── Rate Limit Check Helper ─────────────────────────────────
export async function checkRateLimit(
  ip: string
): Promise<{ success: boolean; limit: number; remaining: number; reset: number }> {
  const { success, limit, remaining, reset } = await ratelimit.limit(ip);
  return { success, limit, remaining, reset };
}

// ─── Extract Client IP from Request ──────────────────────────
export function getClientIp(request: Request): string {
  // Check various headers for the real IP (Vercel, Cloudflare, etc.)
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  // Fallback for local development
  return "127.0.0.1";
}

// ─── Hash IP for privacy ─────────────────────────────────────
import crypto from "crypto";

export function hashIp(ip: string): string {
  return crypto
    .createHash("sha256")
    .update(ip + (process.env.NEXTAUTH_SECRET || "tempmail-salt"))
    .digest("hex")
    .slice(0, 16);
}
