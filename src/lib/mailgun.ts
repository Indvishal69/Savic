// ============================================================
// Mailgun Client
// ============================================================
// Handles Mailgun webhook signature verification and
// email sending (for future features like notifications).
// ============================================================

import crypto from "crypto";

// ─── Webhook Signature Verification ──────────────────────────
// Mailgun signs every webhook request with HMAC-SHA256.
// We MUST verify this before processing any inbound email.
export interface MailgunSignature {
  timestamp: string;
  token: string;
  signature: string;
}

export function verifyMailgunSignature(
  signingKey: string,
  timestamp: string,
  token: string,
  signature: string
): boolean {
  // Reject if timestamp is older than 2 minutes (replay protection)
  const now = Math.floor(Date.now() / 1000);
  const ts = parseInt(timestamp, 10);
  if (isNaN(ts) || Math.abs(now - ts) > 120) {
    return false;
  }

  // Compute expected signature: HMAC-SHA256(key, timestamp + token)
  const encoded = timestamp + token;
  const expectedSignature = crypto
    .createHmac("sha256", signingKey)
    .update(encoded)
    .digest("hex");

  // Use timing-safe comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(signature, "utf8"),
    Buffer.from(expectedSignature, "utf8")
  );
}

// ─── Parse Mailgun "From" Header ─────────────────────────────
// Mailgun sends "From" in format: "Name <email@example.com>"
export function parseMailgunFrom(fromHeader: string): {
  address: string;
  name: string;
} {
  const match = fromHeader.match(/^"?(.+?)"?\s*<(.+?)>$/);
  if (match) {
    return { name: match[1].trim(), address: match[2].trim().toLowerCase() };
  }
  // Plain email without name
  return { name: "", address: fromHeader.trim().toLowerCase() };
}

// ─── Extract domain from email address ───────────────────────
export function extractDomain(email: string): string {
  const parts = email.split("@");
  return parts.length === 2 ? parts[1].toLowerCase() : "";
}

// ─── Validate email format ───────────────────────────────────
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email) && email.length <= 254;
}

// ─── Generate random username ────────────────────────────────
import { USERNAME_PATTERNS } from "@/constants";

export function generateUsername(): string {
  const pattern =
    USERNAME_PATTERNS[Math.floor(Math.random() * USERNAME_PATTERNS.length)];
  const suffix =
    pattern.suffixes[Math.floor(Math.random() * pattern.suffixes.length)];
  const number = Math.floor(Math.random() * 999) + 1;
  return `${pattern.prefix}${suffix}${number}`;
}
