// ============================================================
// API Middleware
// ============================================================
// Rate limiting, IP extraction, and request validation.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp, hashIp } from "@/lib/rate-limiter";
import { rateLimitResponse } from "./response";

// ─── Rate Limit Middleware ───────────────────────────────────
export async function withRateLimit(request: NextRequest) {
  const ip = getClientIp(request);
  const { success, limit, remaining, reset } = await checkRateLimit(ip);

  if (!success) {
    // Log rate limit hit
    console.warn(`[RateLimit] Blocked IP hash: ${hashIp(ip)}, endpoint: ${request.nextUrl.pathname}`);
    return rateLimitResponse(reset);
  }

  return null; // No response = proceed
}

// ─── Get Client IP from NextRequest ──────────────────────────
export function getClientIpFromRequest(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp;
  return "127.0.0.1";
}

// ─── Add Security Headers ────────────────────────────────────
export function addSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  return response;
}
