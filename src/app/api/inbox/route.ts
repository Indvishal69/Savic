// ============================================================
// POST /api/inbox  — Create new temporary inbox
// GET /api/inbox    — Get inbox by ID
// ============================================================

import { NextRequest } from "next/server";
import crypto from "crypto";
import {
  ensureDatabase, createInbox, getInboxById,
  countActiveInboxesByIp, getActiveDomains, countUnreadEmails,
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

export async function POST(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    await ensureDatabase();
    const body = await request.json();
    const parsed = createInboxSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues.map((i) => i.message).join(", "), 400);
    }

    const { username: inputUsername, domainId } = parsed.data;
    const ip = getClientIp(request);
    const ipHash = hashIp(ip);

    const activeCount = await countActiveInboxesByIp(ipHash);
    if (activeCount >= MAX_INBOXES_PER_IP) {
      return errorResponse(`Maximum ${MAX_INBOXES_PER_IP} active inboxes. Wait for one to expire.`, 429);
    }

    let domain: any;
    const domains = await getActiveDomains() as any[];
    if (domainId) {
      domain = domains.find((d: any) => d.id === domainId);
      if (!domain) return errorResponse("Domain not found", 400);
    } else {
      if (domains.length === 0) return errorResponse("No domains available", 503);
      domain = domains[Math.floor(Math.random() * domains.length)];
    }

    const username = inputUsername || generateUsername();
    const address = `${username}@${domain.name}`;
    const inboxId = generateId();
    const expiryMinutes = domain.expiryMins || DEFAULT_EXPIRY_MINUTES;
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString();

    await createInbox({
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

export async function GET(request: NextRequest) {
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    await ensureDatabase();
    const inboxId = request.nextUrl.searchParams.get("inboxId");
    if (!inboxId) return errorResponse("inboxId required", 400);

    const inbox = await getInboxById(inboxId) as any;
    if (!inbox) return errorResponse("Inbox not found", 404);

    const unreadCount = await countUnreadEmails(inbox.id);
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
