// ============================================================
// GET /api/cleanup
// ============================================================

import { NextRequest } from "next/server";
import { ensureDatabase } from "@/lib/db";
import { runCleanup } from "@/lib/cron";
import { successResponse, errorResponse } from "@/app/api/_utils/response";

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const secretFromQuery = request.nextUrl.searchParams.get("secret");
    const cronSecret = process.env.CRON_SECRET || "tempmail-cron-secret";

    const isValid = authHeader === `Bearer ${cronSecret}` || secretFromQuery === cronSecret;
    if (!isValid) return errorResponse("Unauthorized", 401);

    await ensureDatabase();
    const result = await runCleanup();
    return successResponse(result);
  } catch (error) {
    console.error("[Cleanup] Error:", error);
    return errorResponse("Cleanup failed", 500);
  }
}
