// ============================================================
// Email Utilities
// ============================================================
// Generic email utilities — no external API dependencies.
// ============================================================

import { USERNAME_PATTERNS } from "@/constants";

// ─── Parse "From" Header ─────────────────────────────────────
export function parseFromHeader(fromHeader: string): {
  address: string;
  name: string;
} {
  const match = fromHeader.match(/^"?(.+?)"?\s*<(.+?)>$/);
  if (match) {
    return { name: match[1].trim(), address: match[2].trim().toLowerCase() };
  }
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
export function generateUsername(): string {
  const pattern =
    USERNAME_PATTERNS[Math.floor(Math.random() * USERNAME_PATTERNS.length)];
  const suffix =
    pattern.suffixes[Math.floor(Math.random() * pattern.suffixes.length)];
  const number = Math.floor(Math.random() * 999) + 1;
  return `${pattern.prefix}${suffix}${number}`;
}
