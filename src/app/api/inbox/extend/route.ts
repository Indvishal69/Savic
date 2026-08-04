// ============================================================
// POST /api/inbox/extend
// ============================================================
// Extends inbox expiry by 30 minutes.
// ============================================================

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { setActiveInbox } from "@/lib/redis";
import { extendInboxSchema } from "@/lib/validations";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { EXTEND_MINUTES } from "@/constants";
import { Inbox } from "@/types/inbox";

export async function POST(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const body = await request.json();
    const parsed = extendInboxSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((i) => i.message).join(", "),
        400
      );
    }

    const { inboxId, additionalMinutes } = parsed.data;

    const inbox = await prisma.inbox.findUnique({
      where: { id: inboxId },
      include: { domain: { select: { name: true } } },
    });

    if (!inbox) {
      return errorResponse("Inbox not found", 404);
    }

    if (inbox.isExpired) {
      return errorResponse("Cannot extend an expired inbox", 400);
    }

    // Calculate new expiry: current expiry + additional minutes
    const mins = additionalMinutes || EXTEND_MINUTES;
    const currentExpiry = inbox.expiresAt > new Date() ? inbox.expiresAt : new Date();
    const newExpiry = new Date(currentExpiry.getTime() + mins * 60 * 1000);

    const updated = await prisma.inbox.update({
      where: { id: inboxId },
      data: {
        expiresAt: newExpiry,
        extendedAt: new Date(),
      },
      include: {
        domain: { select: { name: true } },
        _count: { select: { emails: true } },
      },
    });

    // Update Redis cache
    const remainingMinutes = Math.floor(
      (newExpiry.getTime() - Date.now()) / (1000 * 60)
    );
    await setActiveInbox(updated.address, updated.id, remainingMinutes * 60);

    const unreadCount = await prisma.email.count({
      where: { inboxId: updated.id, isRead: false, isDeleted: false },
    });

    const response: Inbox = {
      id: updated.id,
      address: updated.address,
      username: updated.username,
      domain: updated.domain.name,
      expiresAt: updated.expiresAt.toISOString(),
      extendedAt: updated.extendedAt?.toISOString() || null,
      emailCount: updated._count.emails,
      unreadCount,
      createdAt: updated.createdAt.toISOString(),
      remainingMinutes,
    };

    return successResponse(response, `Inbox extended by ${mins} minutes`);
  } catch (error) {
    console.error("[Inbox Extend] Error:", error);
    return errorResponse("Failed to extend inbox", 500);
  }
}
