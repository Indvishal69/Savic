// ============================================================
// Cron Job Helpers (SQLite)
// ============================================================
// Handles automatic cleanup of expired inboxes and emails.
// ============================================================

import { getExpiredInboxes, markInboxExpired, db } from "./db";

export interface CleanupResult {
  deletedEmails: number;
  deletedInboxes: number;
  freedBytes: number;
  duration: number;
}

export async function runCleanup(): Promise<CleanupResult> {
  const startTime = Date.now();
  let deletedEmails = 0;
  let deletedInboxes = 0;
  let freedBytes = 0;

  try {
    const expiredInboxes = getExpiredInboxes(200);

    if (expiredInboxes.length === 0) {
      return { deletedEmails: 0, deletedInboxes: 0, freedBytes: 0, duration: Date.now() - startTime };
    }

    const inboxIds = expiredInboxes.map((i: any) => i.id);

    for (const inbox of expiredInboxes) {
      // Calculate size to free
      const sizeRow = db.prepare("SELECT COALESCE(SUM(total_size), 0) as total FROM emails WHERE inbox_id = ?").get(inbox.id) as any;
      freedBytes += sizeRow?.total || 0;

      // Delete emails
      const result = db.prepare("DELETE FROM emails WHERE inbox_id = ?").run(inbox.id);
      deletedEmails += result.changes;

      // Mark inbox expired
      markInboxExpired(inbox.id);
      deletedInboxes++;
    }

    // Update stats
    const today = new Date().toISOString().split("T")[0];
    const existing = db.prepare("SELECT id FROM statistics WHERE date = ?").get(today);
    if (existing) {
      db.prepare("UPDATE statistics SET emails_expired = emails_expired + ?, updated_at = datetime('now') WHERE date = ?").run(deletedEmails, today);
    }

    console.log(`[Cleanup] Processed ${expiredInboxes.length} inboxes, deleted ${deletedEmails} emails, freed ${freedBytes} bytes`);
  } catch (error) {
    console.error("[Cleanup] Error:", error);
    throw error;
  }

  return { deletedEmails, deletedInboxes, freedBytes, duration: Date.now() - startTime };
}
