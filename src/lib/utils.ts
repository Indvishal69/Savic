// ============================================================
// Utility Functions
// ============================================================

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// ─── Tailwind Class Merge Utility ────────────────────────────
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ─── Format Bytes to Human Readable ──────────────────────────
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

// ─── Format Duration (minutes to human readable) ─────────────
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return "Expired";
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${Math.floor(minutes)}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

// ─── Format Remaining Time (with countdown) ──────────────────
export function formatCountdown(expiresAt: Date | string): {
  text: string;
  isExpired: boolean;
  percentage: number;
  totalMinutes: number;
} {
  const now = new Date();
  const exp = typeof expiresAt === "string" ? new Date(expiresAt) : expiresAt;
  const diffMs = exp.getTime() - now.getTime();
  const totalMinutes = diffMs / (1000 * 60);

  if (totalMinutes <= 0) {
    return { text: "Expired", isExpired: true, percentage: 0, totalMinutes: 0 };
  }

  const hours = Math.floor(totalMinutes / 60);
  const mins = Math.floor(totalMinutes % 60);
  const secs = Math.floor((diffMs % (1000 * 60)) / 1000);

  let text: string;
  if (hours > 0) {
    text = `${hours}h ${mins}m ${secs}s`;
  } else {
    text = `${mins}m ${secs}s`;
  }

  // Calculate percentage remaining (assuming 45 min default)
  const totalExpiryMs = 45 * 60 * 1000; // Default 45 minutes
  const elapsedMs = totalExpiryMs - diffMs;
  const percentage = Math.max(0, Math.min(100, (diffMs / totalExpiryMs) * 100));

  return { text, isExpired: false, percentage, totalMinutes };
}

// ─── Sleep utility for testing ───────────────────────────────
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Truncate string ─────────────────────────────────────────
export function truncate(str: string, maxLength: number): string {
  if (!str) return "";
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + "…";
}

// ─── Generate random ID ──────────────────────────────────────
export function generateId(length = 8): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}
