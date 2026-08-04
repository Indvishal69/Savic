// ============================================================
// Email Parser (mailparser)
// ============================================================
// Parses raw MIME email content into structured data.
// Handles HTML, plain text, headers, attachments, inline images.
// ============================================================

import { simpleParser, ParsedMail, AddressObject } from "mailparser";
import { EmailAddress, EmailAttachment } from "@/types/email";

// ─── Parse Raw MIME Content ──────────────────────────────────
export interface FullParsedEmail {
  from: EmailAddress;
  to: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  headers: Array<{ key: string; value: string }>;
  attachments: EmailAttachmentData[];
  totalSize: number;
  messageId: string;
  date: Date;
}

export interface EmailAttachmentData {
  filename: string;
  contentType: string;
  size: number;
  content: Buffer;
  contentId?: string;
  isInline: boolean;
}

export async function parseRawEmail(rawMime: string | Buffer): Promise<FullParsedEmail> {
  const parsed: ParsedMail = await simpleParser(rawMime);

  // ─── Extract sender ──────────────────────────────────────
  const fromAddr = extractAddress(parsed.from);
  const from: EmailAddress = {
    address: fromAddr.address,
    name: fromAddr.name || undefined,
  };

  // ─── Extract recipient ───────────────────────────────────
  const toAddress = extractRecipientAddress(parsed.to);

  // ─── Extract headers ─────────────────────────────────────
  const headers: Array<{ key: string; value: string }> = [];
  parsed.headers.forEach((value, key) => {
    headers.push({
      key,
      value: typeof value === "string" ? value : JSON.stringify(value),
    });
  });

  // ─── Extract attachments ─────────────────────────────────
  const attachments: EmailAttachmentData[] = [];
  if (parsed.attachments) {
    for (const att of parsed.attachments) {
      attachments.push({
        filename: att.filename || "unnamed",
        contentType: att.contentType || "application/octet-stream",
        size: att.size,
        content: att.content,
        contentId: att.contentId || undefined,
        isInline: att.contentDisposition === "inline",
      });
    }
  }

  // ─── Calculate total size ────────────────────────────────
  const bodySize = Buffer.byteLength(parsed.html || parsed.text || "", "utf8");
  const attachSize = attachments.reduce((sum, a) => sum + a.size, 0);

  return {
    from,
    to: toAddress,
    subject: parsed.subject || "(no subject)",
    textBody: parsed.text || "",
    htmlBody: parsed.html || "",
    headers,
    attachments,
    totalSize: bodySize + attachSize,
    messageId: parsed.messageId || "",
    date: parsed.date || new Date(),
  };
}

// ─── Helpers ─────────────────────────────────────────────────
function extractAddress(addr?: AddressObject | AddressObject[]): EmailAddress {
  if (!addr) return { address: "unknown@unknown.com" };
  const a = Array.isArray(addr) ? addr[0] : addr;
  if (!a || !a.value || a.value.length === 0) {
    return { address: "unknown@unknown.com" };
  }
  const first = a.value[0];
  return {
    address: first.address || "unknown@unknown.com",
    name: first.name || undefined,
  };
}

function extractRecipientAddress(
  addr?: AddressObject | AddressObject[]
): string {
  if (!addr) return "";
  const a = Array.isArray(addr) ? addr[0] : addr;
  if (!a || !a.value || a.value.length === 0) return "";
  return a.value[0].address || "";
}

// ─── Extract plain text preview from email ───────────────────
export function extractPreview(textBody: string | null, maxLength = 100): string {
  if (!textBody) return "";
  // Remove excessive whitespace and newlines
  const clean = textBody
    .replace(/\r\n/g, " ")
    .replace(/\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= maxLength) return clean;
  return clean.slice(0, maxLength) + "…";
}

// ─── Format relative time ────────────────────────────────────
export function formatTimeAgo(date: Date | string): string {
  const now = new Date();
  const d = typeof date === "string" ? new Date(date) : date;
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);

  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  return d.toLocaleDateString();
}
