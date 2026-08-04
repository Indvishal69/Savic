// ============================================================
// GET /api/domain
// ============================================================
// Returns list of active email domains for the dropdown.
// ============================================================

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { DomainOption } from "@/types/domain";

export async function GET(request: NextRequest) {
  // Rate limit
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const domains = await prisma.domain.findMany({
      where: {
        isActive: true,
        mxStatus: "verified",
      },
      orderBy: { priority: "desc" },
      select: {
        id: true,
        name: true,
        expiryMins: true,
      },
    });

    const options: DomainOption[] = domains.map((d: { id: string; name: string; expiryMins: number }) => ({
      id: d.id,
      name: d.name,
      label: `@${d.name}`,
      expiryMins: d.expiryMins,
    }));

    return successResponse(options);
  } catch (error) {
    console.error("[Domain] Error fetching domains:", error);
    return errorResponse("Failed to fetch domains", 500);
  }
}
