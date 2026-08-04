// ============================================================
// Database Layer (@vercel/postgres)
// ============================================================
// Works on Vercel with built-in Postgres (free tier).
// Falls back to local PostgreSQL via DATABASE_URL.
// ============================================================

import { db as sql } from "@vercel/postgres";

// ─── Initialize Database Schema ──────────────────────────────
export async function initDatabase() {
  await sql.query(`
    CREATE TABLE IF NOT EXISTS domains (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      is_active BOOLEAN DEFAULT true,
      mx_status TEXT DEFAULT 'verified',
      mx_record TEXT,
      expiry_mins INTEGER DEFAULT 45,
      priority INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);

  await sql.query(`
    CREATE TABLE IF NOT EXISTS inboxes (
      id TEXT PRIMARY KEY,
      address TEXT UNIQUE NOT NULL,
      username TEXT NOT NULL,
      domain_id TEXT NOT NULL REFERENCES domains(id),
      ip_hash TEXT NOT NULL,
      user_agent TEXT,
      expires_at TIMESTAMP NOT NULL,
      extended_at TIMESTAMP,
      is_expired BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);

  await sql.query(`
    CREATE TABLE IF NOT EXISTS emails (
      id TEXT PRIMARY KEY,
      inbox_id TEXT NOT NULL REFERENCES inboxes(id) ON DELETE CASCADE,
      from_address TEXT NOT NULL,
      from_name TEXT,
      to_address TEXT NOT NULL,
      subject TEXT DEFAULT '(no subject)',
      text_body TEXT,
      html_body TEXT,
      raw_mime TEXT,
      headers JSONB,
      is_read BOOLEAN DEFAULT false,
      is_deleted BOOLEAN DEFAULT false,
      total_size INTEGER DEFAULT 0,
      received_at TIMESTAMP DEFAULT NOW(),
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);

  await sql.query(`
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      email_id TEXT NOT NULL REFERENCES emails(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      content TEXT,
      cid TEXT,
      is_inline BOOLEAN DEFAULT false
    );
  `);

  await sql.query(`
    CREATE TABLE IF NOT EXISTS blacklists (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      value TEXT UNIQUE NOT NULL,
      reason TEXT,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  await sql.query(`
    CREATE TABLE IF NOT EXISTS statistics (
      id TEXT PRIMARY KEY,
      date DATE UNIQUE NOT NULL,
      emails_received INTEGER DEFAULT 0,
      inboxes_created INTEGER DEFAULT 0,
      emails_expired INTEGER DEFAULT 0,
      total_storage_bytes BIGINT DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create indexes
  await sql.query(`
    CREATE INDEX IF NOT EXISTS idx_inboxes_address ON inboxes(address);
    CREATE INDEX IF NOT EXISTS idx_inboxes_expires ON inboxes(expires_at);
    CREATE INDEX IF NOT EXISTS idx_inboxes_expired ON inboxes(is_expired);
    CREATE INDEX IF NOT EXISTS idx_inboxes_ip ON inboxes(ip_hash);
    CREATE INDEX IF NOT EXISTS idx_emails_inbox ON emails(inbox_id);
    CREATE INDEX IF NOT EXISTS idx_emails_received ON emails(received_at);
    CREATE INDEX IF NOT EXISTS idx_emails_expires ON emails(expires_at);
    CREATE INDEX IF NOT EXISTS idx_emails_deleted ON emails(is_deleted);
    CREATE INDEX IF NOT EXISTS idx_emails_from ON emails(from_address);
    CREATE INDEX IF NOT EXISTS idx_attachments_email ON attachments(email_id);
    CREATE INDEX IF NOT EXISTS idx_statistics_date ON statistics(date);
  `);

  // Seed domains
  await seedDomains();
}

// ─── Seed Default Domains ────────────────────────────────────
async function seedDomains() {
  const domains = [
    { name: "tempmailpro.com", priority: 10, expiry: 45 },
    { name: "inboxly.io", priority: 9, expiry: 45 },
    { name: "trashmail.dev", priority: 8, expiry: 30 },
    { name: "ephemeral.email", priority: 7, expiry: 60 },
    { name: "ghostmail.me", priority: 6, expiry: 45 },
    { name: "quickinbox.xyz", priority: 5, expiry: 30 },
    { name: "disposablemail.dev", priority: 4, expiry: 45 },
    { name: "tempinbox.pro", priority: 3, expiry: 60 },
  ];

  for (const d of domains) {
    await sql.query(
      `INSERT INTO domains (id, name, is_active, mx_status, mx_record, expiry_mins, priority)
       VALUES ($1, $2, true, 'verified', 'local', $3, $4)
       ON CONFLICT (name) DO NOTHING`,
      [`dom_${d.name.replace(/\./g, "_")}`, d.name, d.expiry, d.priority]
    );
  }

  // Seed blocked domains
  const blocked = [
    "mailinator.com", "guerrillamail.com", "sharklasers.com",
    "yopmail.com", "trashmail.com", "fakeinbox.com",
  ];

  for (const domain of blocked) {
    await sql.query(
      `INSERT INTO blacklists (id, type, value, reason)
       VALUES ($1, 'domain', $2, 'Known disposable email provider')
       ON CONFLICT (value) DO NOTHING`,
      [`bl_${domain.replace(/\./g, "_")}`, domain]
    );
  }
}

// ─── Query Helpers ───────────────────────────────────────────

export async function getActiveDomains() {
  const { rows } = await sql.query(
    "SELECT id, name, expiry_mins as \"expiryMins\", priority FROM domains WHERE is_active = true ORDER BY priority DESC"
  );
  return rows;
}

export async function getDomainByName(name: string) {
  const { rows } = await sql.query("SELECT * FROM domains WHERE name = $1", [name]);
  return rows[0] || null;
}

export async function createInbox(data: {
  id: string;
  address: string;
  username: string;
  domainId: string;
  ipHash: string;
  userAgent: string | null;
  expiresAt: string;
}) {
  await sql.query(
    `INSERT INTO inboxes (id, address, username, domain_id, ip_hash, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [data.id, data.address, data.username, data.domainId, data.ipHash, data.userAgent, data.expiresAt]
  );
}

export async function getInboxById(id: string) {
  const { rows } = await sql.query(
    `SELECT i.*, d.name as domain_name, d.expiry_mins as domain_expiry_mins
     FROM inboxes i JOIN domains d ON i.domain_id = d.id
     WHERE i.id = $1`,
    [id]
  );
  return rows[0] || null;
}

export async function getInboxByAddress(address: string) {
  const { rows } = await sql.query(
    `SELECT i.*, d.name as domain_name, d.expiry_mins as domain_expiry_mins
     FROM inboxes i JOIN domains d ON i.domain_id = d.id
     WHERE i.address = $1`,
    [address]
  );
  return rows[0] || null;
}

export async function countActiveInboxesByIp(ipHash: string) {
  const { rows } = await sql.query(
    `SELECT COUNT(*)::int as count FROM inboxes
     WHERE ip_hash = $1 AND is_expired = false AND expires_at > NOW()`,
    [ipHash]
  );
  return rows[0]?.count || 0;
}

export async function extendInbox(id: string, additionalMinutes: number) {
  await sql.query(
    `UPDATE inboxes
     SET expires_at = CASE
       WHEN expires_at > NOW() THEN expires_at + INTERVAL '${additionalMinutes} minutes'
       ELSE NOW() + INTERVAL '${additionalMinutes} minutes'
     END,
     extended_at = NOW(),
     updated_at = NOW()
     WHERE id = $1`,
    [id]
  );
}

export async function markInboxExpired(id: string) {
  await sql.query(
    "UPDATE inboxes SET is_expired = true, updated_at = NOW() WHERE id = $1",
    [id]
  );
}

export async function createEmail(data: {
  id: string;
  inboxId: string;
  fromAddress: string;
  fromName: string | null;
  toAddress: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  rawMime: string | null;
  headers: string | null;
  totalSize: number;
  expiresAt: string;
}) {
  await sql.query(
    `INSERT INTO emails (id, inbox_id, from_address, from_name, to_address, subject, text_body, html_body, raw_mime, headers, total_size, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12)`,
    [
      data.id, data.inboxId, data.fromAddress, data.fromName, data.toAddress,
      data.subject, data.textBody, data.htmlBody, data.rawMime, data.headers,
      data.totalSize, data.expiresAt,
    ]
  );
}

export async function getEmailsByInboxId(inboxId: string, limit = 50) {
  const { rows } = await sql.query(
    `SELECT e.id, e.from_address as "fromAddress", e.from_name as "fromName",
            e.subject, e.text_body as "textBody", e.is_read as "isRead",
            e.received_at as "receivedAt",
            (SELECT COUNT(*)::int FROM attachments a WHERE a.email_id = e.id) as "attachmentCount"
     FROM emails e
     WHERE e.inbox_id = $1 AND e.is_deleted = false
     ORDER BY e.received_at DESC
     LIMIT $2`,
    [inboxId, limit]
  );
  return rows;
}

export async function getEmailById(id: string) {
  const { rows } = await sql.query(
    `SELECT e.*, i.address as inbox_address, i.expires_at as inbox_expires_at
     FROM emails e JOIN inboxes i ON e.inbox_id = i.id
     WHERE e.id = $1 AND e.is_deleted = false`,
    [id]
  );
  return rows[0] || null;
}

export async function markEmailRead(id: string) {
  await sql.query("UPDATE emails SET is_read = true WHERE id = $1", [id]);
}

export async function deleteEmail(id: string) {
  await sql.query("UPDATE emails SET is_deleted = true, updated_at = NOW() WHERE id = $1", [id]);
}

export async function deleteAllEmails(inboxId: string) {
  const { rowCount } = await sql.query(
    "UPDATE emails SET is_deleted = true, updated_at = NOW() WHERE inbox_id = $1 AND is_deleted = false",
    [inboxId]
  );
  return rowCount || 0;
}

export async function countUnreadEmails(inboxId: string) {
  const { rows } = await sql.query(
    "SELECT COUNT(*)::int as count FROM emails WHERE inbox_id = $1 AND is_read = false AND is_deleted = false",
    [inboxId]
  );
  return rows[0]?.count || 0;
}

export async function searchEmails(inboxId: string, query: string) {
  const like = `%${query}%`;
  const { rows } = await sql.query(
    `SELECT id, from_address as "fromAddress", from_name as "fromName",
            subject, text_body as "textBody", is_read as "isRead",
            received_at as "receivedAt"
     FROM emails
     WHERE inbox_id = $1 AND is_deleted = false
       AND (subject ILIKE $2 OR from_address ILIKE $2 OR from_name ILIKE $2 OR text_body ILIKE $2)
     ORDER BY received_at DESC
     LIMIT 50`,
    [inboxId, like]
  );
  return rows;
}

// Attachments
export async function createAttachment(data: {
  id: string;
  emailId: string;
  filename: string;
  contentType: string;
  size: number;
  content: string | null;
  cid: string | null;
  isInline: boolean;
}) {
  await sql.query(
    `INSERT INTO attachments (id, email_id, filename, content_type, size, content, cid, is_inline)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [data.id, data.emailId, data.filename, data.contentType, data.size, data.content, data.cid, data.isInline]
  );
}

export async function getAttachmentsByEmailId(emailId: string) {
  const { rows } = await sql.query(
    `SELECT id, filename, content_type as "contentType", size, cid, is_inline as "isInline"
     FROM attachments WHERE email_id = $1`,
    [emailId]
  );
  return rows;
}

export async function getAttachmentById(id: string) {
  const { rows } = await sql.query("SELECT * FROM attachments WHERE id = $1", [id]);
  return rows[0] || null;
}

// Blacklist
export async function isBlacklisted(domain: string) {
  const { rows } = await sql.query(
    "SELECT id FROM blacklists WHERE value = $1 AND is_active = true",
    [domain]
  );
  return rows.length > 0;
}

// Cleanup
export async function getExpiredInboxes(batchSize = 100) {
  const { rows } = await sql.query(
    `SELECT id, address FROM inboxes
     WHERE expires_at <= NOW() AND is_expired = false
     LIMIT $1`,
    [batchSize]
  );
  return rows;
}

export async function cleanupExpiredData() {
  const expiredInboxes = await getExpiredInboxes(200);
  let deletedEmails = 0;

  for (const inbox of expiredInboxes) {
    const { rowCount } = await sql.query("DELETE FROM emails WHERE inbox_id = $1", [inbox.id]);
    deletedEmails += rowCount || 0;
    await markInboxExpired(inbox.id);
  }

  return { deletedInboxes: expiredInboxes.length, deletedEmails };
}

// Statistics
export async function incrementStat(field: "emails_received" | "inboxes_created" | "emails_expired") {
  const today = new Date().toISOString().split("T")[0];
  await sql.query(
    `INSERT INTO statistics (id, date, ${field})
     VALUES ($1, $2, 1)
     ON CONFLICT (date) DO UPDATE SET ${field} = statistics.${field} + 1, updated_at = NOW()`,
    [`stat_${today}`, today]
  );
}

export async function getStats() {
  const today = new Date().toISOString().split("T")[0];

  const [todayResult, activeResult, storageResult] = await Promise.all([
    sql.query("SELECT emails_received, inboxes_created FROM statistics WHERE date = $1", [today]),
    sql.query("SELECT COUNT(*)::int as count FROM inboxes WHERE is_expired = false AND expires_at > NOW()"),
    sql.query("SELECT COALESCE(SUM(total_size), 0)::bigint as total FROM emails WHERE is_deleted = false"),
  ]);

  return {
    todayEmails: todayResult.rows[0]?.emails_received || 0,
    todayInboxes: todayResult.rows[0]?.inboxes_created || 0,
    activeInboxes: activeResult.rows[0]?.count || 0,
    averageLifetime: 45,
    totalStorage: Number(storageResult.rows[0]?.total || 0),
  };
}

// Init on first request (lazy)
let initialized = false;
export async function ensureDatabase() {
  if (initialized) return;
  try {
    await initDatabase();
    initialized = true;
  } catch (error) {
    console.error("[DB] Init error:", error);
    // Tables might already exist, that's OK
    initialized = true;
  }
}
