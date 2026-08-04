// ============================================================
// SQLite Database Layer (better-sqlite3)
// ============================================================
// Zero-dependency database: no PostgreSQL, no Neon, no cloud.
// Just a local SQLite file that works out of the box.
// ============================================================

import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "tempmail.db");

// Ensure data directory exists
import fs from "fs";
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH, {
  verbose: process.env.NODE_ENV === "development" ? console.log : undefined,
});

// ─── Performance: WAL mode + foreign keys ────────────────────
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

// ─── Initialize Schema ───────────────────────────────────────
export function initDatabase() {
  db.exec(`
    -- Domains table
    CREATE TABLE IF NOT EXISTS domains (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      is_active INTEGER DEFAULT 1,
      mx_status TEXT DEFAULT 'verified',
      mx_record TEXT,
      expiry_mins INTEGER DEFAULT 45,
      priority INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- Inboxes table
    CREATE TABLE IF NOT EXISTS inboxes (
      id TEXT PRIMARY KEY,
      address TEXT UNIQUE NOT NULL,
      username TEXT NOT NULL,
      domain_id TEXT NOT NULL,
      ip_hash TEXT NOT NULL,
      user_agent TEXT,
      expires_at TEXT NOT NULL,
      extended_at TEXT,
      is_expired INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (domain_id) REFERENCES domains(id)
    );

    -- Emails table
    CREATE TABLE IF NOT EXISTS emails (
      id TEXT PRIMARY KEY,
      inbox_id TEXT NOT NULL,
      from_address TEXT NOT NULL,
      from_name TEXT,
      to_address TEXT NOT NULL,
      subject TEXT DEFAULT '(no subject)',
      text_body TEXT,
      html_body TEXT,
      raw_mime TEXT,
      headers TEXT,
      is_read INTEGER DEFAULT 0,
      is_deleted INTEGER DEFAULT 0,
      total_size INTEGER DEFAULT 0,
      received_at TEXT DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (inbox_id) REFERENCES inboxes(id) ON DELETE CASCADE
    );

    -- Attachments table
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      email_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      content TEXT,
      cid TEXT,
      is_inline INTEGER DEFAULT 0,
      FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE
    );

    -- Blacklist table
    CREATE TABLE IF NOT EXISTS blacklists (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      value TEXT UNIQUE NOT NULL,
      reason TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Statistics table
    CREATE TABLE IF NOT EXISTS statistics (
      id TEXT PRIMARY KEY,
      date TEXT UNIQUE NOT NULL,
      emails_received INTEGER DEFAULT 0,
      inboxes_created INTEGER DEFAULT 0,
      emails_expired INTEGER DEFAULT 0,
      total_storage_bytes INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- Indexes for performance
    CREATE INDEX IF NOT EXISTS idx_inboxes_address ON inboxes(address);
    CREATE INDEX IF NOT EXISTS idx_inboxes_expires ON inboxes(expires_at);
    CREATE INDEX IF NOT EXISTS idx_inboxes_expired ON inboxes(is_expired);
    CREATE INDEX IF NOT EXISTS idx_inboxes_ip ON inboxes(ip_hash);
    CREATE INDEX IF NOT EXISTS idx_inboxes_domain ON inboxes(domain_id);
    CREATE INDEX IF NOT EXISTS idx_emails_inbox ON emails(inbox_id);
    CREATE INDEX IF NOT EXISTS idx_emails_received ON emails(received_at);
    CREATE INDEX IF NOT EXISTS idx_emails_expires ON emails(expires_at);
    CREATE INDEX IF NOT EXISTS idx_emails_deleted ON emails(is_deleted);
    CREATE INDEX IF NOT EXISTS idx_emails_read ON emails(is_read);
    CREATE INDEX IF NOT EXISTS idx_emails_from ON emails(from_address);
    CREATE INDEX IF NOT EXISTS idx_attachments_email ON attachments(email_id);
    CREATE INDEX IF NOT EXISTS idx_blacklists_type ON blacklists(type);
    CREATE INDEX IF NOT EXISTS idx_blacklists_active ON blacklists(is_active);
    CREATE INDEX IF NOT EXISTS idx_statistics_date ON statistics(date);
  `);

  // ─── Seed domains ──────────────────────────────────────────
  seedDomains();
}

// ─── Seed Default Domains ────────────────────────────────────
function seedDomains() {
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

  const insert = db.prepare(`
    INSERT OR IGNORE INTO domains (id, name, is_active, mx_status, mx_record, expiry_mins, priority)
    VALUES (?, ?, 1, 'verified', 'local', ?, ?)
  `);

  for (const d of domains) {
    insert.run(`dom_${d.name.replace(/\./g, "_")}`, d.name, d.expiry, d.priority);
  }

  // Seed blocked sender domains
  const blockedDomains = [
    "mailinator.com", "guerrillamail.com", "sharklasers.com",
    "yopmail.com", "trashmail.com", "fakeinbox.com",
  ];

  const insertBlock = db.prepare(`
    INSERT OR IGNORE INTO blacklists (id, type, value, reason)
    VALUES (?, 'domain', ?, 'Known disposable email provider')
  `);

  for (const domain of blockedDomains) {
    insertBlock.run(`bl_${domain.replace(/\./g, "_")}`, domain);
  }
}

// ─── Query Helpers ───────────────────────────────────────────

// Domains
export function getActiveDomains() {
  return db
    .prepare(
      "SELECT id, name, expiry_mins as expiryMins, priority FROM domains WHERE is_active = 1 ORDER BY priority DESC"
    )
    .all();
}

export function getDomainByName(name: string) {
  return db.prepare("SELECT * FROM domains WHERE name = ?").get(name) as any;
}

// Inboxes
export function createInbox(data: {
  id: string;
  address: string;
  username: string;
  domainId: string;
  ipHash: string;
  userAgent: string | null;
  expiresAt: string;
}) {
  db.prepare(
    `INSERT INTO inboxes (id, address, username, domain_id, ip_hash, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(data.id, data.address, data.username, data.domainId, data.ipHash, data.userAgent, data.expiresAt);
}

export function getInboxByAddress(address: string) {
  return db
    .prepare(
      `SELECT i.*, d.name as domain_name, d.expiry_mins as domain_expiry_mins
       FROM inboxes i JOIN domains d ON i.domain_id = d.id
       WHERE i.address = ?`
    )
    .get(address) as any;
}

export function getInboxById(id: string) {
  return db
    .prepare(
      `SELECT i.*, d.name as domain_name, d.expiry_mins as domain_expiry_mins
       FROM inboxes i JOIN domains d ON i.domain_id = d.id
       WHERE i.id = ?`
    )
    .get(id) as any;
}

export function countActiveInboxesByIp(ipHash: string) {
  const row = db
    .prepare(
      `SELECT COUNT(*) as count FROM inboxes
       WHERE ip_hash = ? AND is_expired = 0 AND expires_at > datetime('now')`
    )
    .get(ipHash) as any;
  return row?.count || 0;
}

export function extendInbox(id: string, additionalMinutes: number) {
  db.prepare(
    `UPDATE inboxes
     SET expires_at = CASE
       WHEN expires_at > datetime('now')
       THEN datetime(expires_at, '+' || ? || ' minutes')
       ELSE datetime('now', '+' || ? || ' minutes')
     END,
     extended_at = datetime('now'),
     updated_at = datetime('now')
     WHERE id = ?`
  ).run(additionalMinutes, additionalMinutes, id);
}

export function markInboxExpired(id: string) {
  db.prepare("UPDATE inboxes SET is_expired = 1, updated_at = datetime('now') WHERE id = ?").run(id);
}

// Emails
export function createEmail(data: {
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
  db.prepare(
    `INSERT INTO emails (id, inbox_id, from_address, from_name, to_address, subject, text_body, html_body, raw_mime, headers, total_size, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    data.id, data.inboxId, data.fromAddress, data.fromName, data.toAddress,
    data.subject, data.textBody, data.htmlBody, data.rawMime, data.headers,
    data.totalSize, data.expiresAt
  );
}

export function getEmailsByInboxId(inboxId: string, limit = 50) {
  return db
    .prepare(
      `SELECT id, from_address as fromAddress, from_name as fromName,
              subject, text_body as textBody, is_read as isRead,
              received_at as receivedAt,
              (SELECT COUNT(*) FROM attachments WHERE email_id = emails.id) as attachmentCount
       FROM emails
       WHERE inbox_id = ? AND is_deleted = 0
       ORDER BY received_at DESC
       LIMIT ?`
    )
    .all(inboxId, limit) as any[];
}

export function getEmailById(id: string) {
  return db
    .prepare(
      `SELECT e.*, i.address as inbox_address, i.expires_at as inbox_expires_at
       FROM emails e JOIN inboxes i ON e.inbox_id = i.id
       WHERE e.id = ? AND e.is_deleted = 0`
    )
    .get(id) as any;
}

export function markEmailRead(id: string) {
  db.prepare("UPDATE emails SET is_read = 1 WHERE id = ?").run(id);
}

export function deleteEmail(id: string) {
  db.prepare("UPDATE emails SET is_deleted = 1, updated_at = datetime('now') WHERE id = ?").run(id);
}

export function deleteAllEmails(inboxId: string) {
  const result = db.prepare("UPDATE emails SET is_deleted = 1, updated_at = datetime('now') WHERE inbox_id = ? AND is_deleted = 0").run(inboxId);
  return result.changes;
}

export function countUnreadEmails(inboxId: string) {
  const row = db
    .prepare("SELECT COUNT(*) as count FROM emails WHERE inbox_id = ? AND is_read = 0 AND is_deleted = 0")
    .get(inboxId) as any;
  return row?.count || 0;
}

export function searchEmails(inboxId: string, query: string) {
  const like = `%${query}%`;
  return db
    .prepare(
      `SELECT id, from_address as fromAddress, from_name as fromName,
              subject, text_body as textBody, is_read as isRead,
              received_at as receivedAt
       FROM emails
       WHERE inbox_id = ? AND is_deleted = 0
         AND (subject LIKE ? OR from_address LIKE ? OR from_name LIKE ? OR text_body LIKE ?)
       ORDER BY received_at DESC
       LIMIT 50`
    )
    .all(inboxId, like, like, like, like) as any[];
}

// Attachments
export function createAttachment(data: {
  id: string;
  emailId: string;
  filename: string;
  contentType: string;
  size: number;
  content: string | null;
  cid: string | null;
  isInline: boolean;
}) {
  db.prepare(
    `INSERT INTO attachments (id, email_id, filename, content_type, size, content, cid, is_inline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(data.id, data.emailId, data.filename, data.contentType, data.size, data.content, data.cid, data.isInline ? 1 : 0);
}

export function getAttachmentsByEmailId(emailId: string) {
  return db
    .prepare(
      `SELECT id, filename, content_type as contentType, size, cid, is_inline as isInline
       FROM attachments WHERE email_id = ?`
    )
    .all(emailId) as any[];
}

export function getAttachmentById(id: string) {
  return db.prepare("SELECT * FROM attachments WHERE id = ?").get(id) as any;
}

// Blacklist
export function isBlacklisted(domain: string) {
  const row = db
    .prepare("SELECT id FROM blacklists WHERE value = ? AND is_active = 1")
    .get(domain);
  return !!row;
}

// Cleanup
export function getExpiredInboxes(batchSize = 100) {
  return db
    .prepare(
      `SELECT id, address FROM inboxes
       WHERE expires_at <= datetime('now') AND is_expired = 0
       LIMIT ?`
    )
    .all(batchSize) as any[];
}

export function cleanupExpiredData() {
  const expiredInboxes = getExpiredInboxes(200);
  let deletedEmails = 0;

  for (const inbox of expiredInboxes) {
    const result = db.prepare("DELETE FROM emails WHERE inbox_id = ?").run(inbox.id);
    deletedEmails += result.changes;
    markInboxExpired(inbox.id);
  }

  return { deletedInboxes: expiredInboxes.length, deletedEmails };
}

// Statistics
export function incrementStat(field: "emails_received" | "inboxes_created" | "emails_expired") {
  const today = new Date().toISOString().split("T")[0];
  const existing = db.prepare("SELECT id FROM statistics WHERE date = ?").get(today);

  if (existing) {
    db.prepare(`UPDATE statistics SET ${field} = ${field} + 1, updated_at = datetime('now') WHERE date = ?`).run(today);
  } else {
    db.prepare(
      `INSERT INTO statistics (id, date, ${field}) VALUES (?, ?, 1)`
    ).run(`stat_${today}`, today);
  }
}

export function getStats() {
  const today = new Date().toISOString().split("T")[0];

  const todayStats = db.prepare("SELECT * FROM statistics WHERE date = ?").get(today) as any;

  const activeInboxes = db
    .prepare("SELECT COUNT(*) as count FROM inboxes WHERE is_expired = 0 AND expires_at > datetime('now')")
    .get() as any;

  const totalStorage = db
    .prepare("SELECT COALESCE(SUM(total_size), 0) as total FROM emails WHERE is_deleted = 0")
    .get() as any;

  return {
    todayEmails: todayStats?.emails_received || 0,
    todayInboxes: todayStats?.inboxes_created || 0,
    activeInboxes: activeInboxes?.count || 0,
    averageLifetime: 45,
    totalStorage: totalStorage?.total || 0,
  };
}

export { db };
export default db;
