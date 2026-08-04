// ============================================================
// GET /api/email?inboxId=xxx    — List emails
// DELETE /api/email?inboxId=xxx — Delete all emails
// ============================================================

import { NextRequest } from "next/server";
import { getEmailsByInboxId, getInboxById, deleteAllEmails as deleteAllEmailsDb } from "@/lib/db";
import { emailQuerySchema } from "@/lib/validations";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { EmailListItem } from "@/types/email";
import { formatTimeAgo, extractPreview } from "@/lib/email-parser";
import { EMAIL_PREVIEW_LENGTH } from "@/constants";

// ─── GET: List Emails ────────────────────────────────────────
export async function GET(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const inboxId = request.nextUrl.searchParams.get("inboxId");
    if (!inboxId) return errorResponse("inboxId required", 400);

    const inbox = getInboxById(inboxId) as any;
    if (!inbox) return errorResponse("Inbox not found", 404);

    const search = request.nextUrl.searchParams.get("search") || "";
    let emails;

    if (search) {
      const { searchEmails } = await import("@/lib/db");
      emails = searchEmails(inboxId, search);
    } else {
      emails = getEmailsByInboxId(inboxId);
    }

    const items: EmailListItem[] = emails.map((email: any) => ({
      id: email.id,
      from: {
        address: email.fromAddress || email.from_address,
        name: email.fromName || email.from_name || undefined,
      },
      subject: email.subject,
      preview: extractPreview(email.textBody || email.text_body, EMAIL_PREVIEW_LENGTH),
      isRead: !!(email.isRead ?? email.is_read),
      hasAttachments: (email.attachmentCount ?? 0) > 0,
      attachmentCount: email.attachmentCount ?? 0,
      receivedAt: email.receivedAt || email.received_at,
      timeAgo: formatTimeAgo(email.receivedAt || email.received_at),
    }));

    return successResponse(items);
  } catch (error) {
    console.error("[Email List] Error:", error);
    return errorResponse("Failed to fetch emails", 500);
  }
}

// ─── DELETE: Delete All Emails ───────────────────────────────
export async function DELETE(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const inboxId = request.nextUrl.searchParams.get("inboxId");
    if (!inboxId) return errorResponse("inboxId required", 400);

    const count = deleteAllEmailsDb(inboxId);
    return successResponse({ deletedCount: count }, `${count} emails deleted`);
  } catch (error) {
    console.error("[Email Delete All] Error:", error);
    return errorResponse("Failed to delete emails", 500);
  }
}
