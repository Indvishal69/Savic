// ============================================================
// Inbox Types
// ============================================================

export interface Inbox {
  id: string;
  address: string;
  username: string;
  domain: string;
  expiresAt: string;    // ISO string
  extendedAt: string | null;
  emailCount: number;
  unreadCount: number;
  createdAt: string;
  remainingMinutes: number;
}

export interface InboxCreateRequest {
  username?: string;       // Custom username (optional, generates random if empty)
  domainId?: string;       // Preferred domain (optional, picks random if empty)
}

export interface InboxCreateResponse {
  inbox: Inbox;
  token: string;           // JWT token for inbox access (stored in cookie)
}

export interface InboxStats {
  totalEmails: number;
  unreadEmails: number;
  totalSize: number;       // In bytes
  createdAt: string;
  expiresAt: string;
  remainingMinutes: number;
}

export interface ExtendInboxRequest {
  inboxId: string;
  additionalMinutes?: number; // Default: 30
}
