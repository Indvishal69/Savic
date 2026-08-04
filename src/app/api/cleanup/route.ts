// ============================================================
// GET /api/cleanup
// ============================================================
// Cron job endpoint: cleans up expired inboxes and emails.
// Protected by CRON_SECRET.
// Triggered by Vercel Cron (every 5 minutes).
// ============================================================

import { NextRequest } from "next/server";
import { runCleanup, cleanupRateLimitLogs } from "@/lib/cron";
import { successResponse, errorResponse } from "@/app/api/_utils/response";

export async function GET(request: NextRequest) {
  try {
    // ─── Verify cron secret ───────────────────────────────
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    // Allow both Bearer token and query param for flexibility
    const secretFromQuery = request.nextUrl.searchParams.get("secret");

    if (cronSecret) {
      const isValid =
        authHeader === `Bearer ${cronSecret}` ||
        secretFromQuery === cronSecret;

      if (!isValid) {
        console.error("[Cleanup] Unauthorized cron request");
        return errorResponse("Unauthorized", 401);
      }
    }

    // ─── Run cleanup ──────────────────────────────────────
    console.log("[Cleanup] Starting cleanup job...");
    const result = await runCleanup();

    // ─── Also cleanup old rate limit logs ─────────────────
    const deletedLogs = await cleanupRateLimitLogs();

    console.log(
      `[Cleanup] Complete: ${result.deletedInboxes} inboxes, ` +
      `${result.deletedEmails} emails, ` +
      `${deletedLogs} rate limit logs, ` +
      `${result.duration}ms`
    );

    return successResponse({
      ...result,
      deletedLogs,
    });
  } catch (error) {
    console.error("[Cleanup] Error:", error);
    return errorResponse("Cleanup failed", 500);
  }
}
