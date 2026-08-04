// ============================================================
// GET /api/email/[id]/attachment/[attachmentId]
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { getAttachmentById } from "@/lib/db";
import { errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; attachmentId: string }> }
) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const { attachmentId } = await params;
    const attachment = getAttachmentById(attachmentId) as any;
    if (!attachment) return errorResponse("Attachment not found", 404);

    // Return base64 content
    return NextResponse.json({
      success: true,
      data: {
        filename: attachment.filename,
        contentType: attachment.content_type,
        size: attachment.size,
        content: attachment.content, // base64
      },
    });
  } catch (error) {
    console.error("[Attachment] Error:", error);
    return errorResponse("Failed to fetch attachment", 500);
  }
}
