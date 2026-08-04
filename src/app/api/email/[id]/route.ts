// ============================================================
// GET /api/email/[id]    — Email detail
// DELETE /api/email/[id] — Delete single email
// ============================================================

import { NextRequest } from "next/server";
import { getEmailById, markEmailRead, deleteEmail, getAttachmentsByEmailId } from "@/lib/db";
import { sanitizeEmailHtml } from "@/lib/sanitizer";
import { formatTimeAgo } from "@/lib/email-parser";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { EmailDetail, EmailAttachment } from "@/types/email";

// ─── GET: Email Detail ───────────────────────────────────────
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const { id } = await params;
    const email = getEmailById(id) as any;
    if (!email) return errorResponse("Email not found", 404);

    // Mark as read
    if (!email.is_read) markEmailRead(id);

    const htmlContent = sanitizeEmailHtml(email.html_body || "");

    // Parse headers
    let headers: Array<{ key: string; value: string }> = [];
    try {
      if (email.headers) {
        const parsed = JSON.parse(email.headers);
        headers = Object.entries(parsed).map(([key, value]) => ({
          key,
          value: String(value),
        }));
      }
    } catch {}

    // Get attachments
    const attachments: EmailAttachment[] = getAttachmentsByEmailId(id).map((att: any) => ({
      id: att.id,
      filename: att.filename,
      contentType: att.content_type || att.contentType,
      size: att.size,
      contentId: att.cid || undefined,
      isInline: !!(att.is_inline ?? att.isInline),
      downloadUrl: `/api/email/${id}/attachment/${att.id}`,
    }));

    const detail: EmailDetail = {
      id: email.id,
      inboxId: email.inbox_id,
      from: {
        address: email.from_address,
        name: email.from_name || undefined,
      },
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

// ─── DELETE: Soft-delete Email ───────────────────────────────
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const { id } = await params;
    deleteEmail(id);
    return successResponse(null, "Email deleted");
  } catch (error) {
    console.error("[Email Delete] Error:", error);
    return errorResponse("Failed to delete email", 500);
  }
}
