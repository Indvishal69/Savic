// ============================================================
// API Response Helpers
// ============================================================
// Standardized response formatting for all API routes.
// ============================================================

import { NextResponse } from "next/server";
import { ApiResponse } from "@/types/api";

// ─── Success Response ────────────────────────────────────────
export function successResponse<T>(data: T, message?: string, status = 200) {
  const body: ApiResponse<T> = { success: true, data, message };
  return NextResponse.json(body, { status });
}

// ─── Error Response ──────────────────────────────────────────
export function errorResponse(
  error: string,
  status = 400,
  details?: unknown
) {
  const body: ApiResponse = { success: false, error };
  if (details && process.env.NODE_ENV === "development") {
    (body as unknown as Record<string, unknown>).details = details;
  }
  return NextResponse.json(body, { status });
}

// ─── Rate Limited Response ───────────────────────────────────
export function rateLimitResponse(resetTime: number) {
  return NextResponse.json(
    { success: false, error: "Too many requests. Please try again later." },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.ceil((resetTime - Date.now()) / 1000)),
        "X-RateLimit-Limit": String(process.env.RATE_LIMIT_MAX || 12),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(resetTime),
      },
    }
  );
}
