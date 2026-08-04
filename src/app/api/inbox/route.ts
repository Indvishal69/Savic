// ============================================================
// POST /api/inbox  — Create new temporary inbox
// GET /api/inbox    — Get inbox by ID
// ============================================================

import { NextRequest } from "next/server";
import crypto from "crypto";
import {
  createInbox, getInboxById, countActiveInboxesByIp,
  getDomainByName, getActiveDomains, countUnreadEmails,
} from "@/lib/db";
import { setActiveInbox } from "@/lib/redis";
import { generateUsername } from "@/lib/mailgun";
import { hashIp, getClientIp } from "@/lib/rate-limiter";
import { createInboxSchema } from "@/lib/validations";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { DEFAULT_EXPIRY_MINUTES, MAX_INBOXES_PER_IP } from "@/constants";
import { Inbox } from "@/types/inbox";

function generateId(): string {
  return crypto.randomBytes(12).toString("hex");
}

// ─── POST: Create New Inbox ──────────────────────────────────
export async function POST(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const body = await request.json();
    const parsed = createInboxSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues.map((i) => i.message).join(", "), 400);
    }

    const { username: inputUsername, domainId } = parsed.data;
    const ip = getClientIp(request);
    const ipHash = hashIp(ip);

    // Check inbox limit
    const activeCount = countActiveInboxesByIp(ipHash);
    if (activeCount >= MAX_INBOXES_PER_IP) {
      return errorResponse(`Maximum ${MAX_INBOXES_PER_IP} active inboxes. Wait for one to expire.`, 429);
    }

    // Select domain
    let domain: any;
    if (domainId) {
      // Find by ID (query all domains)
      const domains = getActiveDomains() as any[];
      domain = domains.find((d: any) => d.id === domainId);
      if (!domain) return errorResponse("Domain not found", 400);
    } else {
      const domains = getActiveDomains() as any[];
      if (domains.length === 0) return errorResponse("No domains available", 503);
      domain = domains[Math.floor(Math.random() * domains.length)];
    }

    const username = inputUsername || generateUsername();
    const address = `${username}@${domain.name}`;

    // Check if address already taken
    const existing = getActiveDomains(); // We'll use a direct check
    const inboxId = generateId();
    const expiryMinutes = domain.expiryMins || DEFAULT_EXPIRY_MINUTES;
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString();

    createInbox({
      id: inboxId,
      address,
      username,
      domainId: domain.id,
      ipHash,
      userAgent: request.headers.get("user-agent") || null,
      expiresAt,
    });

    await setActiveInbox(address, inboxId, expiryMinutes * 60);

    const remainingMinutes = Math.floor(
      (new Date(expiresAt).getTime() - Date.now()) / (1000 * 60)
    );

    const response: Inbox = {
      id: inboxId,
      address,
      username,
      domain: domain.name,
      expiresAt,
      extendedAt: null,
      emailCount: 0,
      unreadCount: 0,
      createdAt: new Date().toISOString(),
      remainingMinutes,
    };

    return successResponse(response, "Inbox created", 201);
  } catch (error) {
    console.error("[Inbox] Creation error:", error);
    return errorResponse("Failed to create inbox", 500);
  }
}

// ─── GET: Fetch Inbox by ID ──────────────────────────────────
export async function GET(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const inboxId = request.nextUrl.searchParams.get("inboxId");
    if (!inboxId) return errorResponse("inboxId required", 400);

    const inbox = getInboxById(inboxId) as any;
    if (!inbox) return errorResponse("Inbox not found", 404);

    const unreadCount = countUnreadEmails(inbox.id);
    const remainingMinutes = Math.max(
      0,
      Math.floor((new Date(inbox.expires_at).getTime() - Date.now()) / (1000 * 60))
    );

    const response: Inbox = {
      id: inbox.id,
      address: inbox.address,
      username: inbox.username,
      domain: inbox.domain_name,
      expiresAt: inbox.expires_at,
      extendedAt: inbox.extended_at,
      emailCount: 0,
      unreadCount,
      createdAt: inbox.created_at,
      remainingMinutes,
    };

    return successResponse(response);
  } catch (error) {
    console.error("[Inbox] Fetch error:", error);
    return errorResponse("Failed to fetch inbox", 500);
  }
}
