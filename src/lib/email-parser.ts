// ============================================================
// Email Parser (mailparser)
// ============================================================
// Parses raw MIME email content into structured data.
// Pure mailparser — no external API dependencies.
// ============================================================

import { simpleParser, ParsedMail, AddressObject } from "mailparser";
import { EmailAddress } from "@/types/email";

export interface FullParsedEmail {
  from: EmailAddress;
  to: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  headers: Array<{ key: string; value: string }>;
  totalSize: number;
  messageId: string;
  date: Date;
}

// ─── Parse Raw MIME Content ──────────────────────────────────
export async function parseRawEmail(rawMime: string | Buffer): Promise<FullParsedEmail> {
  const parsed: ParsedMail = await simpleParser(rawMime);

  const fromAddr = extractAddress(parsed.from);
  const from: EmailAddress = {
    address: fromAddr.address,
    name: fromAddr.name || undefined,
  };

  const toAddress = extractRecipientAddress(parsed.to);

  const headers: Array<{ key: string; value: string }> = [];
  parsed.headers.forEach((value, key) => {
    headers.push({
      key,
      value: typeof value === "string" ? value : JSON.stringify(value),
    });
  });

  const bodySize = Buffer.byteLength(parsed.html || parsed.text || "", "utf8");

  return {
    from,
    to: toAddress,
    subject: parsed.subject || "(no subject)",
    textBody: parsed.text || "",
    htmlBody: parsed.html || "",
    headers,
    totalSize: bodySize,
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

function extractRecipientAddress(addr?: AddressObject | AddressObject[]): string {
  if (!addr) return "";
  const a = Array.isArray(addr) ? addr[0] : addr;
  if (!a || !a.value || a.value.length === 0) return "";
  return a.value[0].address || "";
}

export function extractPreview(textBody: string | null, maxLength = 100): string {
  if (!textBody) return "";
  const clean = textBody
    .replace(/\r\n/g, " ")
    .replace(/\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= maxLength) return clean;
  return clean.slice(0, maxLength) + "…";
}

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
