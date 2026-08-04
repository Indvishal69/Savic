// ============================================================
// GET /api/stats
// ============================================================

import { NextRequest } from "next/server";
import { ensureDatabase, getStats } from "@/lib/db";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";

export async function GET(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    await ensureDatabase();
    const stats = await getStats();
    return successResponse(stats);
  } catch (error) {
    console.error("[Stats] Error:", error);
    return errorResponse("Failed to fetch stats", 500);
  }
}
