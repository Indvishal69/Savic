// ============================================================
// GET /api/email?inboxId=xxx    — List emails
// DELETE /api/email?inboxId=xxx — Delete all emails
// ============================================================

import { NextRequest } from "next/server";
import { ensureDatabase, getEmailsByInboxId, getInboxById, deleteAllEmails as deleteAllEmailsDb, searchEmails } from "@/lib/db";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { EmailListItem } from "@/types/email";
import { formatTimeAgo, extractPreview } from "@/lib/email-parser";
import { EMAIL_PREVIEW_LENGTH } from "@/constants";

export async function GET(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    await ensureDatabase();
    const inboxId = request.nextUrl.searchParams.get("inboxId");
    if (!inboxId) return errorResponse("inboxId required", 400);

    const inbox = await getInboxById(inboxId);
    if (!inbox) return errorResponse("Inbox not found", 404);

    const search = request.nextUrl.searchParams.get("search") || "";
    const emails = search
      ? await searchEmails(inboxId, search)
      : await getEmailsByInboxId(inboxId);

    const items: EmailListItem[] = emails.map((email: any) => ({
      id: email.id,
      from: {
        address: email.fromAddress,
        name: email.fromName || undefined,
      },
      subject: email.subject,
      preview: extractPreview(email.textBody, EMAIL_PREVIEW_LENGTH),
      isRead: !!email.isRead,
      hasAttachments: (email.attachmentCount ?? 0) > 0,
      attachmentCount: email.attachmentCount ?? 0,
      receivedAt: email.receivedAt,
      timeAgo: formatTimeAgo(email.receivedAt),
    }));

    return successResponse(items);
  } catch (error) {
    console.error("[Email List] Error:", error);
    return errorResponse("Failed to fetch emails", 500);
  }
}

export async function DELETE(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    await ensureDatabase();
    const inboxId = request.nextUrl.searchParams.get("inboxId");
    if (!inboxId) return errorResponse("inboxId required", 400);

    const count = await deleteAllEmailsDb(inboxId);
    return successResponse({ deletedCount: count }, `${count} emails deleted`);
  } catch (error) {
    console.error("[Email Delete All] Error:", error);
    return errorResponse("Failed to delete emails", 500);
  }
}
