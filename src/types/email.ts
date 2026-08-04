// ============================================================
// Email Types
// ============================================================

export interface EmailAddress {
  address: string;
  name?: string;
}

export interface EmailAttachment {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  contentId?: string;
  isInline: boolean;
  downloadUrl: string;
}

export interface EmailHeader {
  key: string;
  value: string;
}

export interface ParsedEmail {
  id: string;
  inboxId: string;
  from: EmailAddress;
  to: string;
  subject: string;
  textBody: string | null;
  htmlBody: string | null;
  rawMime: string | null;
  headers: EmailHeader[];
  attachments: EmailAttachment[];
  isRead: boolean;
  isDeleted: boolean;
  totalSize: number;
  receivedAt: string; // ISO string
  expiresAt: string;  // ISO string
  timeAgo: string;    // Human-readable relative time
}

export interface EmailListItem {
  id: string;
  from: EmailAddress;
  subject: string;
  preview: string;    // First 100 chars of text body
  isRead: boolean;
  hasAttachments: boolean;
  attachmentCount: number;
  receivedAt: string;
  timeAgo: string;
}

export interface EmailDetail extends ParsedEmail {
  htmlContent: string;    // Sanitized HTML ready for rendering
  textContent: string;    // Plain text fallback
}
