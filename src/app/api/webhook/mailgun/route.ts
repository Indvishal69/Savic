// ============================================================
// POST /api/webhook/mailgun
// ============================================================
// Mailgun Inbound Email Webhook.
// Receives parsed email data from Mailgun when an email
// is sent to one of our domains.
//
// IMPORTANT: This is the heart of the service.
// - Verifies webhook signature (HMAC-SHA256)
// - Parses full MIME email using mailparser
// - Stores in database with attachments
// - Updates Redis cache
// ============================================================

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { verifyMailgunSignature, parseMailgunFrom } from "@/lib/mailgun";
import { parseRawEmail } from "@/lib/email-parser";
import { sanitizeEmailHtml, stripHtml } from "@/lib/sanitizer";
import { setActiveInbox, incrementStat } from "@/lib/redis";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { extractDomain } from "@/lib/mailgun";
import { BLOCKED_SENDER_DOMAINS, MAX_ATTACHMENT_SIZE } from "@/constants";
import { createHmac } from "crypto";

export async function POST(request: NextRequest) {
  try {
    // ─── Step 1: Parse form data from Mailgun ─────────────
    // Mailgun sends data as multipart/form-data
    const formData = await request.formData();

    const timestamp = formData.get("timestamp") as string;
    const token = formData.get("token") as string;
    const signature = formData.get("signature") as string;
    const from = formData.get("From") as string;
    const to = formData.get("recipient") as string;
    const subject = formData.get("Subject") as string;
    const bodyPlain = formData.get("body-plain") as string;
    const bodyHtml = formData.get("body-html") as string;
    const strippedText = formData.get("stripped-text") as string;
    const strippedHtml = formData.get("stripped-html") as string;
    const messageId = formData.get("Message-Id") as string;
    const attachmentCount = parseInt(
      (formData.get("attachment-count") as string) || "0",
      10
    );

    // ─── Step 2: Verify webhook signature ─────────────────
    const signingKey = process.env.MAILGUN_SIGNING_KEY!;
    if (!timestamp || !token || !signature) {
      console.error("[Webhook] Missing signature fields");
      return errorResponse("Missing webhook signature", 400);
    }

    const isValid = verifyMailgunSignature(
      signingKey,
      timestamp,
      token,
      signature
    );

    if (!isValid) {
      console.error("[Webhook] Invalid signature");
      return errorResponse("Invalid webhook signature", 403);
    }

    // ─── Step 3: Validate recipient ───────────────────────
    if (!to) {
      return errorResponse("Missing recipient", 400);
    }

    const recipientDomain = extractDomain(to);

    // Verify domain is one of ours
    const domain = await prisma.domain.findUnique({
      where: { name: recipientDomain },
    });

    if (!domain || !domain.isActive) {
      console.warn(`[Webhook] Unknown domain: ${recipientDomain}`);
      return successResponse(null, "Domain not handled");
    }

    // ─── Step 4: Find the inbox ───────────────────────────
    const inbox = await prisma.inbox.findUnique({
      where: { address: to.toLowerCase() },
    });

    if (!inbox) {
      console.warn(`[Webhook] No inbox found for: ${to}`);
      // Return success to avoid Mailgun retries for unknown addresses
      return successResponse(null, "Inbox not found");
    }

    // Check if inbox is expired
    if (inbox.isExpired || inbox.expiresAt < new Date()) {
      console.warn(`[Webhook] Inbox expired: ${to}`);
      return successResponse(null, "Inbox expired");
    }

    // ─── Step 5: Check sender blacklist ───────────────────
    const senderDomain = extractDomain(from);
    if (BLOCKED_SENDER_DOMAINS.includes(senderDomain)) {
      console.warn(`[Webhook] Blocked sender domain: ${senderDomain}`);
      await prisma.blacklist.upsert({
        where: { value: senderDomain },
        create: { type: "domain", value: senderDomain, reason: "Disposable email provider" },
        update: {},
      });
      return successResponse(null, "Sender blocked");
    }

    // ─── Step 6: Parse full MIME email ────────────────────
    let parsed;
    try {
      // Build raw MIME from form data if available
      const rawMime = formData.get("body-mime") as string || "";

      if (rawMime) {
        parsed = await parseRawEmail(rawMime);
      } else {
        // Fallback: construct from Mailgun form fields
        parsed = {
          from: parseMailgunFrom(from || "unknown@unknown.com"),
          to: to.toLowerCase(),
          subject: subject || "(no subject)",
          textBody: strippedText || bodyPlain || "",
          htmlBody: strippedHtml || bodyHtml || "",
          headers: [],
          attachments: [],
          totalSize: Buffer.byteLength(bodyHtml || bodyPlain || "", "utf8"),
          messageId: messageId || "",
          date: new Date(),
        };
      }
    } catch (parseError) {
      console.error("[Webhook] Email parse error:", parseError);
      // Still save what we have
      parsed = {
        from: parseMailgunFrom(from || "unknown@unknown.com"),
        to: to.toLowerCase(),
        subject: subject || "(no subject)",
        textBody: bodyPlain || "",
        htmlBody: bodyHtml || "",
        headers: [],
        attachments: [],
        totalSize: 0,
        messageId: messageId || "",
        date: new Date(),
      };
    }

    // ─── Step 7: Process attachments ──────────────────────
    const attachmentData: Array<{
      filename: string;
      contentType: string;
      size: number;
      content: string | null;
      storageUrl: string | null;
      cid: string | null;
      isInline: boolean;
    }> = [];

    if (parsed.attachments && parsed.attachments.length > 0) {
      for (const att of parsed.attachments) {
        if (att.size > MAX_ATTACHMENT_SIZE) {
          console.warn(`[Webhook] Attachment too large: ${att.filename} (${att.size} bytes)`);
          continue;
        }

        // Store small attachments as base64 in DB
        const isSmall = att.size < 5 * 1024 * 1024; // 5MB
        attachmentData.push({
          filename: att.filename,
          contentType: att.contentType,
          size: att.size,
          content: isSmall ? att.content.toString("base64") : null,
          storageUrl: !isSmall ? null : null, // TODO: Upload to external storage for large files
          cid: att.contentId || null,
          isInline: att.isInline,
        });
      }
    }

    // Also handle Mailgun form-data attachments
    for (let i = 1; i <= attachmentCount; i++) {
      const file = formData.get(`attachment-${i}`) as File | null;
      if (file && file.size <= MAX_ATTACHMENT_SIZE) {
        const buffer = Buffer.from(await file.arrayBuffer());
        attachmentData.push({
          filename: file.name || `attachment-${i}`,
          contentType: file.type || "application/octet-stream",
          size: file.size,
          content: buffer.toString("base64"),
          storageUrl: null,
          cid: null,
          isInline: false,
        });
      }
    }

    // ─── Step 8: Sanitize HTML ────────────────────────────
    const sanitizedHtml = sanitizeEmailHtml(parsed.htmlBody);
    const textContent = parsed.textBody || stripHtml(parsed.htmlBody);

    // ─── Step 9: Store in database ────────────────────────
    const email = await prisma.email.create({
      data: {
        inboxId: inbox.id,
        fromAddress: parsed.from.address,
        fromName: parsed.from.name || null,
        toAddress: to.toLowerCase(),
        subject: parsed.subject,
        textBody: textContent,
        htmlBody: sanitizedHtml,
        rawMime: formData.get("body-mime") as string || null,
        headers: parsed.headers.length > 0
          ? parsed.headers.reduce(
              (acc, h) => ({ ...acc, [h.key]: h.value }),
              {}
            )
          : null,
        totalSize: parsed.totalSize,
        expiresAt: inbox.expiresAt,
        receivedAt: parsed.date || new Date(),
        attachments: {
          create: attachmentData,
        },
      },
    });

    // ─── Step 10: Update stats & cache ────────────────────
    await incrementStat("emailsReceived");

    console.log(
      `[Webhook] Email stored: ${email.id} → ${to} from ${parsed.from.address}`
    );

    return successResponse({ emailId: email.id }, "Email received");
  } catch (error) {
    console.error("[Webhook] Critical error:", error);
    // Still return 200 to prevent Mailgun from retrying endlessly
    return successResponse(null, "Processed with errors");
  }
}
