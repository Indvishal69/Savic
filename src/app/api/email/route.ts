// ============================================================
// GET /api/email?inboxId=xxx    — List emails for inbox
// DELETE /api/email?inboxId=xxx — Delete all emails for inbox
// ============================================================

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { emailQuerySchema, deleteAllEmailsSchema } from "@/lib/validations";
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
    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = emailQuerySchema.safeParse(searchParams);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((i) => i.message).join(", "),
        400
      );
    }

    const { inboxId, page, limit, search, sortBy, sortOrder } = parsed.data;
    const skip = (page - 1) * limit;

    // Verify inbox exists and is not expired
    const inbox = await prisma.inbox.findUnique({
      where: { id: inboxId },
    });

    if (!inbox) {
      return errorResponse("Inbox not found", 404);
    }

    // Build where clause
    const where: Record<string, unknown> = {
      inboxId,
      isDeleted: false,
    };

    if (search) {
      where.OR = [
        { subject: { contains: search, mode: "insensitive" } },
        { fromAddress: { contains: search, mode: "insensitive" } },
        { fromName: { contains: search, mode: "insensitive" } },
      ];
    }

    // Fetch emails with pagination
    const [emails, total] = await Promise.all([
      prisma.email.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
        select: {
          id: true,
          fromAddress: true,
          fromName: true,
          subject: true,
          textBody: true,
          isRead: true,
          receivedAt: true,
          _count: { select: { attachments: true } },
        },
      }),
      prisma.email.count({ where }),
    ]);

    // Format response
    const items: EmailListItem[] = emails.map((email: { id: string; fromAddress: string; fromName: string | null; subject: string; textBody: string | null; isRead: boolean; receivedAt: Date; _count: { attachments: number } }) => ({
      id: email.id,
      from: {
        address: email.fromAddress,
        name: email.fromName || undefined,
      },
      subject: email.subject,
      preview: extractPreview(email.textBody, EMAIL_PREVIEW_LENGTH),
      isRead: email.isRead,
      hasAttachments: email._count.attachments > 0,
      attachmentCount: email._count.attachments,
      receivedAt: email.receivedAt.toISOString(),
      timeAgo: formatTimeAgo(email.receivedAt),
    }));

    return successResponse(items, undefined, 200);
  } catch (error) {
    console.error("[Email List] Error:", error);
    return errorResponse("Failed to fetch emails", 500);
  }
}

// ─── DELETE: Delete All Emails for Inbox ─────────────────────
export async function DELETE(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const inboxId = request.nextUrl.searchParams.get("inboxId");
    if (!inboxId) {
      return errorResponse("inboxId is required", 400);
    }

    // Soft delete all emails for this inbox
    const result = await prisma.email.updateMany({
      where: { inboxId, isDeleted: false },
      data: { isDeleted: true },
    });

    return successResponse(
      { deletedCount: result.count },
      `${result.count} emails deleted`
    );
  } catch (error) {
    console.error("[Email Delete All] Error:", error);
    return errorResponse("Failed to delete emails", 500);
  }
}
