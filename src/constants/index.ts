// ============================================================
// App Constants
// ============================================================

// ─── App Info ────────────────────────────────────────────────
export const APP_NAME = "TempMail Pro";
export const APP_DESCRIPTION =
  "Disposable email service — protect your real inbox from spam, bots, and data leaks.";
export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// ─── Email Configuration ─────────────────────────────────────
export const DEFAULT_EXPIRY_MINUTES = Number(
  process.env.EMAIL_EXPIRY_MINUTES || 45
);
export const EXTEND_MINUTES = 30;
export const MAX_INBOXES_PER_IP = 6;
export const MAX_EMAILS_PER_INBOX = 100;

// ─── Polling ─────────────────────────────────────────────────
export const POLL_INTERVAL = Number(
  process.env.NEXT_PUBLIC_POLL_INTERVAL || 3500
);

// ─── Attachments ─────────────────────────────────────────────
export const MAX_ATTACHMENT_SIZE = Number(
  process.env.MAX_ATTACHMENT_SIZE || 26_214_400
); // 25MB
export const MAX_INLINE_ATTACHMENT_SIZE = 5 * 1024 * 1024; // 5MB

// ─── Rate Limiting ───────────────────────────────────────────
export const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 12);
export const RATE_LIMIT_WINDOW = Number(
  process.env.RATE_LIMIT_WINDOW || 60_000
);

// ─── Cleanup ─────────────────────────────────────────────────
export const CLEANUP_BATCH_SIZE = 100;
export const CLEANUP_CRON_INTERVAL = "*/5 * * * *"; // every 5 minutes

// ─── Display ─────────────────────────────────────────────────
export const EMAIL_PREVIEW_LENGTH = 100;
export const SUBJECT_MAX_LENGTH = 200;

// ─── Funny Username Patterns ─────────────────────────────────
export const USERNAME_PATTERNS = [
  // Pattern: [adjective][noun][number]
  { prefix: "swift", suffixes: ["fox", "eagle", "hawk", "wolf", "lynx"] },
  { prefix: "cool", suffixes: ["panda", "tiger", "bear", "lion", "dove"] },
  { prefix: "mega", suffixes: ["coder", "hacker", "ninja", "wizard", "geek"] },
  { prefix: "ultra", suffixes: ["star", "moon", "sun", "wave", "bolt"] },
  { prefix: "hyper", suffixes: ["byte", "pixel", "node", "flux", "core"] },
  { prefix: "neon", suffixes: ["spark", "glow", "flash", "dash", "burst"] },
  { prefix: "dark", suffixes: ["knight", "mage", "ranger", "rogue", "sage"] },
  { prefix: "cosmic", suffixes: ["dust", "ray", "storm", "drift", "blaze"] },
  { prefix: "shadow", suffixes: ["fox", "wolf", "blade", "wing", "fire"] },
  { prefix: "quantum", suffixes: ["bit", "byte", "chip", "link", "node"] },
  { prefix: "pixel", suffixes: ["art", "craft", "forge", "lab", "hub"] },
  { prefix: "cyber", suffixes: ["bot", "droid", "drone", "mech", "tech"] },
] as const;

// ─── Disposable Domains Blocklist (for sender filtering) ─────
export const BLOCKED_SENDER_DOMAINS = [
  "mailinator.com",
  "guerrillamail.com",
  "sharklasers.com",
  "guerrillamailblock.com",
  "grr.la",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.de",
  "dispostable.com",
  "yopmail.com",
  "yopmail.fr",
  "trashmail.com",
  "trashmail.me",
  "trashmail.net",
  "fakeinbox.com",
  "tempail.com",
  "throwaway.email",
  "mohmal.com",
];

// ─── Keyboard Shortcuts ──────────────────────────────────────
export const SHORTCUTS = {
  REFRESH: "r",
  COPY_EMAIL: "c",
  DELETE_EMAIL: "d",
  DELETE_ALL: "a",
  CLOSE: "Escape",
  NEXT_EMAIL: "j",
  PREV_EMAIL: "k",
  SEARCH: "/",
} as const;

// ─── Animation Durations (ms) ────────────────────────────────
export const ANIMATIONS = {
  FAST: 150,
  NORMAL: 250,
  SLOW: 400,
  TOAST: 2000,
  COPIED_FEEDBACK: 1500,
} as const;
