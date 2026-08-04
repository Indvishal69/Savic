// ============================================================
// Zod Validation Schemas
// ============================================================
// Input validation for all API routes and server actions.
// ============================================================

import { z } from "zod";

// ─── Inbox Creation ──────────────────────────────────────────
export const createInboxSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username must be at most 30 characters")
    .regex(
      /^[a-z0-9._-]+$/,
      "Username can only contain lowercase letters, numbers, dots, hyphens, and underscores"
    )
    .optional()
    .or(z.literal("")),
  domainId: z.string().optional().or(z.literal("")),
});

export type CreateInboxInput = z.infer<typeof createInboxSchema>;

// ─── Email Query ─────────────────────────────────────────────
export const emailQuerySchema = z.object({
  inboxId: z.string().min(1, "Inbox ID is required"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().optional(),
  sortBy: z.enum(["receivedAt", "subject", "fromAddress"]).default("receivedAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type EmailQueryInput = z.infer<typeof emailQuerySchema>;

// ─── Extend Inbox ────────────────────────────────────────────
export const extendInboxSchema = z.object({
  inboxId: z.string().min(1, "Inbox ID is required"),
  additionalMinutes: z.number().int().min(5).max(120).default(30),
});

export type ExtendInboxInput = z.infer<typeof extendInboxSchema>;

// ─── Delete Email ────────────────────────────────────────────
export const deleteEmailSchema = z.object({
  emailId: z.string().min(1, "Email ID is required"),
});

export const deleteAllEmailsSchema = z.object({
  inboxId: z.string().min(1, "Inbox ID is required"),
});

// ─── Cleanup (Cron) ──────────────────────────────────────────
export const cleanupSchema = z.object({
  secret: z.string().min(1, "Cron secret is required"),
});

// ─── Search/Filter ───────────────────────────────────────────
export const searchSchema = z.object({
  query: z.string().min(1).max(200),
  inboxId: z.string().min(1),
});
