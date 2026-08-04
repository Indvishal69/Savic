// ============================================================
// GET /api/email/[id]    — Email detail
// DELETE /api/email/[id] — Delete single email
// ============================================================

import { NextRequest } from "next/server";
import { ensureDatabase, getEmailById, markEmailRead, deleteEmail, getAttachmentsByEmailId } from "@/lib/db";
import { sanitizeEmailHtml } from "@/lib/sanitizer";
import { formatTimeAgo } from "@/lib/email-parser";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { EmailDetail, EmailAttachment } from "@/types/email";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    await ensureDatabase();
    const { id } = await params;
    const email = await getEmailById(id) as any;
    if (!email) return errorResponse("Email not found", 404);

    if (!email.is_read) await markEmailRead(id);

    const htmlContent = sanitizeEmailHtml(email.html_body || "");

    let headers: Array<{ key: string; value: string }> = [];
    try {
      if (email.headers) {
        const parsed = typeof email.headers === "string" ? JSON.parse(email.headers) : email.headers;
        headers = Object.entries(parsed).map(([key, value]) => ({
          key,
          value: String(value),
        }));
      }
    } catch {}

    const atts = await getAttachmentsByEmailId(id);
    const attachments: EmailAttachment[] = atts.map((att: any) => ({
      id: att.id,
      filename: att.filename,
      contentType: att.contentType,
      size: att.size,
      contentId: att.cid || undefined,
      isInline: !!att.isInline,
      downloadUrl: `/api/email/${id}/attachment/${att.id}`,
    }));

    const detail: EmailDetail = {
      id: email.id,
      inboxId: email.inbox_id,
      from: { address: email.from_address, name: email.from_name || undefined },
      to: email.to_address,
      subject: email.subject,
      textBody: email.text_body,
      htmlBody: email.html_body,
      rawMime: email.raw_mime,
      headers,
      attachments,
      isRead: true,
      isDeleted: false,
      totalSize: email.total_size,
      receivedAt: email.received_at,
      expiresAt: email.expires_at,
      timeAgo: formatTimeAgo(email.received_at),
      htmlContent,
      textContent: email.text_body || "",
    };

    return successResponse(detail);
  } catch (error) {
    console.error("[Email Detail] Error:", error);
    return errorResponse("Failed to fetch email", 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    await ensureDatabase();
    const { id } = await params;
    await deleteEmail(id);
    return successResponse(null, "Email deleted");
  } catch (error) {
    console.error("[Email Delete] Error:", error);
    return errorResponse("Failed to delete email", 500);
  }
}
