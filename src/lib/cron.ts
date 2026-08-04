// ============================================================
// Cron Job Helpers (Vercel Postgres)
// ============================================================

import { getExpiredInboxes, markInboxExpired, ensureDatabase } from "./db";
import { db as sql } from "@vercel/postgres";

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
    const expiredInboxes = await getExpiredInboxes(200);

    if (expiredInboxes.length === 0) {
      return { deletedEmails: 0, deletedInboxes: 0, freedBytes: 0, duration: Date.now() - startTime };
    }

    for (const inbox of expiredInboxes) {
      const { rows } = await sql.query(
        "SELECT COALESCE(SUM(total_size), 0)::bigint as total FROM emails WHERE inbox_id = $1",
        [inbox.id]
      );
      freedBytes += Number(rows[0]?.total || 0);

      const { rowCount } = await sql.query("DELETE FROM emails WHERE inbox_id = $1", [inbox.id]);
      deletedEmails += rowCount || 0;

      await markInboxExpired(inbox.id);
      deletedInboxes++;
    }

    // Update stats
    const today = new Date().toISOString().split("T")[0];
    await sql.query(
      `INSERT INTO statistics (id, date, emails_expired)
       VALUES ($1, $2, $3)
       ON CONFLICT (date) DO UPDATE SET emails_expired = statistics.emails_expired + $3, updated_at = NOW()`,
      [`stat_${today}`, today, deletedEmails]
    );

    console.log(`[Cleanup] Processed ${expiredInboxes.length} inboxes, deleted ${deletedEmails} emails`);
  } catch (error) {
    console.error("[Cleanup] Error:", error);
    throw error;
  }

  return { deletedEmails, deletedInboxes, freedBytes, duration: Date.now() - startTime };
}
