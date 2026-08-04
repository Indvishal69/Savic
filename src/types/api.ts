// ============================================================
// API Response Types
// ============================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface WebhookPayload {
  // Mailgun webhook payload
  "Message-Id": string;
  From: string;
  To: string;
  Subject: string;
  "body-plain": string;
  "body-html": string;
  "stripped-text": string;
  "stripped-html": string;
  "stripped-signature": string;
  timestamp: string;
  token: string;
  signature: string;
  "Content-Type"?: string;
  "attachment-count"?: string;
  "attachment-x"?: File | string;
  [key: string]: unknown;
}

export interface CleanupResult {
  deletedEmails: number;
  deletedInboxes: number;
  freedBytes: number;
  duration: number; // ms
}

export interface ServiceStats {
  todayEmails: number;
  todayInboxes: number;
  activeInboxes: number;
  averageLifetime: number; // minutes
  totalStorage: number;    // bytes
}
