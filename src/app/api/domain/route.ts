// ============================================================
// GET /api/domain
// ============================================================

import { NextRequest } from "next/server";
import { ensureDatabase, getActiveDomains } from "@/lib/db";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { DomainOption } from "@/types/domain";

export async function GET(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    await ensureDatabase();
    const domains = await getActiveDomains() as any[];

    const options: DomainOption[] = domains.map((d) => ({
      id: d.id,
      name: d.name,
      label: `@${d.name}`,
      expiryMins: d.expiryMins,
    }));

    return successResponse(options);
  } catch (error) {
    console.error("[Domain] Error:", error);
    return errorResponse("Failed to fetch domains", 500);
  }
}
