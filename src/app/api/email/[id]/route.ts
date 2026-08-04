// ============================================================
// GET /api/email/[id]    — Get email detail (full HTML, headers, attachments)
// DELETE /api/email/[id] — Soft-delete single email
// ============================================================

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { sanitizeEmailHtml } from "@/lib/sanitizer";
import { formatTimeAgo } from "@/lib/email-parser";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { EmailDetail, EmailAttachment } from "@/types/email";
import { MAX_INLINE_ATTACHMENT_SIZE } from "@/constants";

// ─── GET: Email Detail ───────────────────────────────────────
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const { id } = await params;

    const email = await prisma.email.findUnique({
      where: { id, isDeleted: false },
      include: {
        attachments: true,
        inbox: {
          select: { address: true, expiresAt: true },
        },
      },
    });

    if (!email) {
      return errorResponse("Email not found", 404);
    }

    // Mark as read
    if (!email.isRead) {
      await prisma.email.update({
        where: { id },
        data: { isRead: true },
      });
    }

    // Sanitize HTML for safe rendering
    const htmlContent = sanitizeEmailHtml(email.htmlBody || "");

    // Parse headers from JSON
    const headers = email.headers
      ? Object.entries(email.headers as Record<string, string>).map(
          ([key, value]) => ({ key, value: String(value) })
        )
      : [];

    // Format attachments
    const attachments: EmailAttachment[] = email.attachments.map((att: { id: string; filename: string; contentType: string; size: number; cid: string | null; isInline: boolean }) => ({
      id: att.id,
      filename: att.filename,
      contentType: att.contentType,
      size: att.size,
      contentId: att.cid || undefined,
      isInline: att.isInline,
      downloadUrl: `/api/email/${id}/attachment/${att.id}`,
    }));

    const detail: EmailDetail = {
      id: email.id,
      inboxId: email.inboxId,
      from: {
        address: email.fromAddress,
        name: email.fromName || undefined,
      },
      to: email.toAddress,
      subject: email.subject,
      textBody: email.textBody,
      htmlBody: email.htmlBody,
      rawMime: email.rawMime,
      headers,
      attachments,
      isRead: true,
      isDeleted: email.isDeleted,
      totalSize: email.totalSize,
      receivedAt: email.receivedAt.toISOString(),
      expiresAt: email.expiresAt.toISOString(),
      timeAgo: formatTimeAgo(email.receivedAt),
      htmlContent,
      textContent: email.textBody || "",
    };

    return successResponse(detail);
  } catch (error) {
    console.error("[Email Detail] Error:", error);
    return errorResponse("Failed to fetch email", 500);
  }
}

// ─── DELETE: Soft-delete Single Email ────────────────────────
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const { id } = await params;

    const email = await prisma.email.findUnique({
      where: { id },
    });

    if (!email) {
      return errorResponse("Email not found", 404);
    }

    await prisma.email.update({
      where: { id },
      data: { isDeleted: true },
    });

    return successResponse(null, "Email deleted");
  } catch (error) {
    console.error("[Email Delete] Error:", error);
    return errorResponse("Failed to delete email", 500);
  }
}
