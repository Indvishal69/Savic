// ============================================================
// GET /api/stats
// ============================================================
// Returns service statistics for the landing page.
// ============================================================

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { ServiceStats } from "@/types/api";

export async function GET(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // ─── Run stats queries in parallel ────────────────────
    const [
      todayEmails,
      todayInboxes,
      activeInboxes,
      totalEmailSize,
    ] = await Promise.all([
      // Emails received today
      prisma.email.count({
        where: { receivedAt: { gte: today } },
      }),
      // Inboxes created today
      prisma.inbox.count({
        where: { createdAt: { gte: today } },
      }),
      // Active (non-expired) inboxes
      prisma.inbox.count({
        where: {
          isExpired: false,
          expiresAt: { gt: new Date() },
        },
      }),
      // Total storage used
      prisma.email.aggregate({
        _sum: { totalSize: true },
      }),
    ]);

    // ─── Calculate average inbox lifetime ─────────────────
    // Based on recently expired inboxes
    const recentExpired = await prisma.inbox.findMany({
      where: {
        isExpired: true,
        updatedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      select: {
        createdAt: true,
        updatedAt: true,
      },
      take: 100,
      orderBy: { updatedAt: "desc" },
    });

    let averageLifetime = 45; // Default
    if (recentExpired.length > 0) {
      const totalMinutes = recentExpired.reduce((sum: number, inbox: { createdAt: Date; updatedAt: Date }) => {
        const diff = inbox.updatedAt.getTime() - inbox.createdAt.getTime();
        return sum + diff / (1000 * 60);
      }, 0);
      averageLifetime = Math.round(totalMinutes / recentExpired.length);
    }

    const stats: ServiceStats = {
      todayEmails,
      todayInboxes,
      activeInboxes,
      averageLifetime,
      totalStorage: Number(totalEmailSize._sum.totalSize || 0),
    };

    return successResponse(stats);
  } catch (error) {
    console.error("[Stats] Error:", error);
    return errorResponse("Failed to fetch stats", 500);
  }
}
