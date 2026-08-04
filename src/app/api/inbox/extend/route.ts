// ============================================================
// POST /api/inbox/extend
// ============================================================

import { NextRequest } from "next/server";
import { ensureDatabase, getInboxById, extendInbox as extendInboxDb, countUnreadEmails } from "@/lib/db";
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
    await ensureDatabase();
    const body = await request.json();
    const parsed = extendInboxSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues.map((i) => i.message).join(", "), 400);
    }

    const { inboxId, additionalMinutes } = parsed.data;
    const inbox = await getInboxById(inboxId) as any;
    if (!inbox) return errorResponse("Inbox not found", 404);
    if (inbox.is_expired) return errorResponse("Cannot extend expired inbox", 400);

    const mins = additionalMinutes || EXTEND_MINUTES;
    await extendInboxDb(inboxId, mins);

    const updated = await getInboxById(inboxId) as any;
    const remainingMinutes = Math.max(
      0,
      Math.floor((new Date(updated.expires_at).getTime() - Date.now()) / (1000 * 60))
    );

    await setActiveInbox(updated.address, updated.id, remainingMinutes * 60);

    const unreadCount = await countUnreadEmails(updated.id);

    const response: Inbox = {
      id: updated.id,
      address: updated.address,
      username: updated.username,
      domain: updated.domain_name,
      expiresAt: updated.expires_at,
      extendedAt: updated.extended_at,
      emailCount: 0,
      unreadCount,
      createdAt: updated.created_at,
      remainingMinutes,
    };

    return successResponse(response, `Extended by ${mins} minutes`);
  } catch (error) {
    console.error("[Extend] Error:", error);
    return errorResponse("Failed to extend inbox", 500);
  }
}
