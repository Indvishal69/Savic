// ============================================================
// Cron Job Helpers
// ============================================================
// Handles automatic cleanup of expired inboxes and emails.
// Triggered by Vercel Cron or manual API call.
// ============================================================

import prisma from "./prisma";
import { CLEANUP_BATCH_SIZE } from "@/constants";
import { CleanupResult } from "@/types/api";

// ─── Cleanup Expired Emails & Inboxes ────────────────────────
export async function runCleanup(): Promise<CleanupResult> {
  const startTime = Date.now();

  let deletedEmails = 0;
  let deletedInboxes = 0;
  let freedBytes = 0;

  try {
    // ─── Step 1: Find expired inboxes ──────────────────────
    const expiredInboxes: Array<{ id: string; address: string }> = await prisma.inbox.findMany({
      where: {
        expiresAt: { lte: new Date() },
        isExpired: false,
      },
      select: {
        id: true,
        address: true,
      },
      take: CLEANUP_BATCH_SIZE,
    });

    if (expiredInboxes.length === 0) {
      return {
        deletedEmails: 0,
        deletedInboxes: 0,
        freedBytes: 0,
        duration: Date.now() - startTime,
      };
    }

    const inboxIds = expiredInboxes.map((i) => i.id);

    // ─── Step 2: Calculate storage to free ─────────────────
    const sizeResult = await prisma.email.aggregate({
      where: { inboxId: { in: inboxIds } },
      _sum: { totalSize: true },
    });
    freedBytes = Number(sizeResult._sum.totalSize || 0);

    // ─── Step 3: Delete attachments first (cascade) ────────
    // Prisma cascade handles this, but let's be explicit for clarity.

    // ─── Step 4: Delete emails ─────────────────────────────
    const deletedEmailsResult = await prisma.email.deleteMany({
      where: { inboxId: { in: inboxIds } },
    });
    deletedEmails = deletedEmailsResult.count;

    // ─── Step 5: Mark inboxes as expired ───────────────────
    // We soft-delete rather than hard-delete for analytics
    const deletedInboxesResult = await prisma.inbox.updateMany({
      where: { id: { in: inboxIds } },
      data: { isExpired: true },
    });
    deletedInboxes = deletedInboxesResult.count;

    // ─── Step 6: Update daily statistics ───────────────────
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    await prisma.statistic.upsert({
      where: { date: today },
      create: {
        date: today,
        emailsExpired: deletedEmails,
        totalStorageBytes: BigInt(0),
      },
      update: {
        emailsExpired: { increment: deletedEmails },
      },
    });

    console.log(
      `[Cleanup] Processed ${expiredInboxes.length} expired inboxes, ` +
      `deleted ${deletedEmails} emails, freed ${freedBytes} bytes`
    );
  } catch (error) {
    console.error("[Cleanup] Error during cleanup:", error);
    throw error;
  }

  return {
    deletedEmails,
    deletedInboxes,
    freedBytes,
    duration: Date.now() - startTime,
  };
}

// ─── Cleanup Old Rate Limit Logs ─────────────────────────────
export async function cleanupRateLimitLogs(): Promise<number> {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const result = await prisma.rateLimitLog.deleteMany({
    where: {
      createdAt: { lte: thirtyDaysAgo },
    },
  });

  return result.count;
}

// ─── Cleanup Old Statistics ──────────────────────────────────
export async function cleanupOldStats(): Promise<number> {
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  const result = await prisma.statistic.deleteMany({
    where: {
      date: { lte: ninetyDaysAgo },
    },
  });

  return result.count;
}
