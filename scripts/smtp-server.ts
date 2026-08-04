// ============================================================
// Local SMTP Server (smtp-server)
// ============================================================
// Receives real emails directly — no Mailgun, no webhooks.
// Runs on port 25 (or configurable) as a background process.
// Parses MIME, stores in SQLite.
//
// Usage:
//   npx tsx scripts/smtp-server.ts
//   SMTP_PORT=25 npx tsx scripts/smtp-server.ts
// ============================================================

import { SMTPServer } from "smtp-server";
import { simpleParser } from "mailparser";
import Database from "better-sqlite3";
import crypto from "crypto";
import path from "path";
import fs from "fs";

// ─── Database Setup ──────────────────────────────────────────
const DB_PATH = path.join(process.cwd(), "data", "tempmail.db");
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const PORT = Number(process.env.SMTP_PORT || 2525);
const HOST = process.env.SMTP_HOST || "0.0.0.0";

// ─── Blocked sender domains ─────────────────────────────────
const BLOCKED_DOMAINS = new Set([
  "mailinator.com", "guerrillamail.com", "sharklasers.com",
  "yopmail.com", "trashmail.com", "fakeinbox.com",
]);

function extractDomain(email: string): string {
  const parts = email.split("@");
  return parts.length === 2 ? parts[1].toLowerCase() : "";
}

function generateId(): string {
  return crypto.randomBytes(12).toString("hex");
}

// ─── Sanitize HTML (simple server-side) ──────────────────────
function sanitizeHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/javascript:/gi, "removed:");
}

function stripHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

// ─── SMTP Server ─────────────────────────────────────────────
const server = new SMTPServer({
  disabledCommands: ["AUTH"],
  allowInsecureAuth: true,
  authOptional: true,
  size: 26214400, // 25MB max

  // Validate recipient — only accept emails to our domains
  onRcptTo(address: { address: string }, session: any, callback: (err?: Error) => void) {
    const recipient = address.address.toLowerCase();
    const domain = extractDomain(recipient);

    // Check if domain exists in our database
    const domainRow = db.prepare("SELECT id, name, expiry_mins FROM domains WHERE name = ? AND is_active = 1").get(domain) as any;

    if (!domainRow) {
      console.log(`[SMTP] Rejected: unknown domain ${domain}`);
      return callback(new Error(`Domain ${domain} is not handled`));
    }

    // Check if inbox exists for this recipient
    const inbox = db.prepare("SELECT id, expires_at FROM inboxes WHERE address = ?").get(recipient) as any;

    if (!inbox) {
      console.log(`[SMTP] Rejected: no inbox for ${recipient}`);
      return callback(new Error(`No inbox for ${recipient}`));
    }

    // Check if inbox is expired
    if (new Date(inbox.expires_at) < new Date()) {
      console.log(`[SMTP] Rejected: inbox expired ${recipient}`);
      return callback(new Error(`Inbox expired for ${recipient}`));
    }

    callback();
  },

  // Handle incoming email
  onData(stream: any, session: any, callback: (err?: Error) => void) {
    let rawEmail = "";

    stream.on("data", (chunk: Buffer) => {
      rawEmail += chunk.toString();
    });

    stream.on("end", async () => {
      try {
        // Parse the email
        const parsed = await simpleParser(rawEmail);

        // Get recipient
        const toArray = Array.isArray(parsed.to) ? parsed.to : (parsed.to ? [parsed.to] : []);
        const toAddress = toArray.length > 0 && toArray[0].value.length > 0
          ? toArray[0].value[0].address?.toLowerCase() || ""
          : "";
        if (!toAddress) {
          console.log("[SMTP] No recipient found");
          return callback();
        }

        // Extract sender info
        const fromObj = Array.isArray(parsed.from) ? parsed.from[0] : parsed.from;
        const fromAddress = fromObj?.address?.toLowerCase() || "unknown@unknown.com";
        const fromName = fromObj?.value?.[0]?.name || "";
        const senderDomain = extractDomain(fromAddress);

        // Check blocked sender domains
        if (BLOCKED_DOMAINS.has(senderDomain)) {
          console.log(`[SMTP] Blocked sender domain: ${senderDomain}`);
          return callback();
        }

        // Get inbox
        const inbox = db.prepare(
          "SELECT id, address, expires_at FROM inboxes WHERE address = ? AND is_expired = 0"
        ).get(toAddress) as any;

        if (!inbox) {
          console.log(`[SMTP] No inbox for: ${toAddress}`);
          return callback();
        }

        // Check expiry
        if (new Date(inbox.expires_at) < new Date()) {
          console.log(`[SMTP] Inbox expired: ${toAddress}`);
          return callback();
        }

        // Build headers JSON
        const headers: Record<string, string> = {};
        parsed.headers.forEach((value: any, key: string) => {
          headers[key] = typeof value === "string" ? value : JSON.stringify(value);
        });

        // Process attachments
        const attachments = parsed.attachments || [];
        for (const att of attachments) {
          const isSmall = att.size < 5 * 1024 * 1024; // 5MB
          const attachmentId = generateId();

          db.prepare(
            `INSERT INTO attachments (id, email_id, filename, content_type, size, content, cid, is_inline)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            attachmentId,
            "", // Will be updated after email is created
            att.filename || "unnamed",
            att.contentType || "application/octet-stream",
            att.size,
            isSmall ? att.content.toString("base64") : null,
            att.contentId || null,
            att.contentDisposition === "inline" ? 1 : 0
          );
        }

        // Sanitize HTML
        const htmlBody = sanitizeHtml(parsed.html || "");
        const textBody = parsed.text || stripHtml(parsed.html || "");

        // Calculate size
        const bodySize = Buffer.byteLength(htmlBody + textBody, "utf8");
        const attachSize = attachments.reduce((sum: number, a: any) => sum + a.size, 0);

        // Generate email ID
        const emailId = generateId();

        // Store email
        db.prepare(
          `INSERT INTO emails (id, inbox_id, from_address, from_name, to_address, subject, text_body, html_body, raw_mime, headers, total_size, expires_at, received_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        ).run(
          emailId,
          inbox.id,
          fromAddress,
          fromName || null,
          toAddress,
          parsed.subject || "(no subject)",
          textBody,
          htmlBody,
          rawEmail,
          JSON.stringify(headers),
          bodySize + attachSize,
          inbox.expires_at
        );

        // Update attachment email_id references
        db.prepare("UPDATE attachments SET email_id = ? WHERE email_id = ''").run(emailId);

        // Update stats
        const today = new Date().toISOString().split("T")[0];
        const existing = db.prepare("SELECT id FROM statistics WHERE date = ?").get(today);
        if (existing) {
          db.prepare("UPDATE statistics SET emails_received = emails_received + 1, updated_at = datetime('now') WHERE date = ?").run(today);
        } else {
          db.prepare("INSERT INTO statistics (id, date, emails_received) VALUES (?, ?, 1)").run(`stat_${today}`, today);
        }

        console.log(`[SMTP] ✅ Email stored: ${emailId} → ${toAddress} from ${fromAddress} ("${parsed.subject}")`);
        callback();
      } catch (error) {
        console.error("[SMTP] Error processing email:", error);
        callback(); // Don't reject, just log
      }
    });

    stream.on("error", (err: Error) => {
      console.error("[SMTP] Stream error:", err);
      callback(err);
    });
  },
});

// ─── Start Server ────────────────────────────────────────────
server.on("error", (err: Error) => {
  console.error("[SMTP] Server error:", err);
});

server.listen(PORT, HOST, () => {
  console.log(`
╔══════════════════════════════════════════════════════════╗
║           📬 TempMail SMTP Server Running!               ║
╠══════════════════════════════════════════════════════════╣
║  Host: ${HOST.padEnd(47)}║
║  Port: ${String(PORT).padEnd(47)}║
║                                                          ║
║  Accepting emails for configured domains.                ║
║  Configure your MX records to point to this server.      ║
╚══════════════════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("\n[SMTP] Shutting down...");
  server.close(() => {
    db.close();
    process.exit(0);
  });
});

process.on("SIGTERM", () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
});
