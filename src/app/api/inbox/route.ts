// ============================================================
// POST /api/inbox  — Create new temporary inbox
// GET /api/inbox    — Get inbox by ID (via query param)
// ============================================================

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { setActiveInbox } from "@/lib/redis";
import { generateUsername, extractDomain } from "@/lib/mailgun";
import { hashIp, getClientIp } from "@/lib/rate-limiter";
import { createInboxSchema } from "@/lib/validations";
import { successResponse, errorResponse } from "@/app/api/_utils/response";
import { withRateLimit } from "@/app/api/_utils/middleware";
import { DEFAULT_EXPIRY_MINUTES, MAX_INBOXES_PER_IP } from "@/constants";
import { Inbox } from "@/types/inbox";
import { incrementStat } from "@/lib/redis";

// ─── POST: Create New Inbox ──────────────────────────────────
export async function POST(request: NextRequest) {
  // Rate limit
  const rateLimited = await withRateLimit(request);
  if (rateLimited) return rateLimited;

  try {
    const body = await request.json();
    const parsed = createInboxSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((i) => i.message).join(", "),
        400
      );
    }

    const { username: inputUsername, domainId } = parsed.data;

    // Get client IP for abuse tracking
    const ip = getClientIp(request);
    const ipHash = hashIp(ip);

    // Check how many active inboxes this IP has
    const activeInboxCount = await prisma.inbox.count({
      where: {
        ipHash,
        isExpired: false,
        expiresAt: { gt: new Date() },
      },
    });

    if (activeInboxCount >= MAX_INBOXES_PER_IP) {
      return errorResponse(
        `Maximum ${MAX_INBOXES_PER_IP} active inboxes per user. Please wait for one to expire.`,
        429
      );
    }

    // ─── Select domain ────────────────────────────────────
    let domain;
    if (domainId) {
      domain = await prisma.domain.findUnique({ where: { id: domainId } });
      if (!domain || !domain.isActive) {
        return errorResponse("Selected domain is not available", 400);
      }
    } else {
      // Pick a random active domain
      const domains = await prisma.domain.findMany({
        where: { isActive: true, mxStatus: "verified" },
      });
      if (domains.length === 0) {
        return errorResponse("No email domains available", 503);
      }
      domain = domains[Math.floor(Math.random() * domains.length)];
    }

    // ─── Generate username ────────────────────────────────
    const username = inputUsername || generateUsername();
    const address = `${username}@${domain.name}`;

    // Check if address already exists
    const existing = await prisma.inbox.findUnique({
      where: { address },
    });
    if (existing && !existing.isExpired) {
      return errorResponse("This email address is already taken. Try another.", 409);
    }

    // ─── Calculate expiry ─────────────────────────────────
    const expiryMinutes = domain.expiryMins || DEFAULT_EXPIRY_MINUTES;
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    // ─── Create inbox in database ─────────────────────────
    const inbox = await prisma.inbox.create({
      data: {
        address,
        username,
        domainId: domain.id,
        ipHash,
        userAgent: request.headers.get("user-agent") || null,
        expiresAt,
      },
      include: {
        domain: { select: { name: true } },
        _count: { select: { emails: true } },
      },
    });

    // ─── Cache in Redis ───────────────────────────────────
    await setActiveInbox(address, inbox.id, expiryMinutes * 60);

    // ─── Update stats ─────────────────────────────────────
    await incrementStat("inboxesCreated");

    // ─── Return inbox ─────────────────────────────────────
    const remainingMinutes = Math.floor(
      (expiresAt.getTime() - Date.now()) / (1000 * 60)
    );

    const response: Inbox = {
      id: inbox.id,
      address: inbox.address,
      username: inbox.username,
      domain: inbox.domain.name,
      expiresAt: inbox.expiresAt.toISOString(),
      extendedAt: inbox.extendedAt?.toISOString() || null,
      emailCount: inbox._count.emails,
      unreadCount: 0,
      createdAt: inbox.createdAt.toISOString(),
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
    if (!inboxId) {
      return errorResponse("inboxId is required", 400);
    }

    const inbox = await prisma.inbox.findUnique({
      where: { id: inboxId },
      include: {
        domain: { select: { name: true } },
        _count: { select: { emails: true } },
      },
    });

    if (!inbox) {
      return errorResponse("Inbox not found", 404);
    }

    const unreadCount = await prisma.email.count({
      where: { inboxId: inbox.id, isRead: false, isDeleted: false },
    });

    const remainingMinutes = Math.max(
      0,
      Math.floor((inbox.expiresAt.getTime() - Date.now()) / (1000 * 60))
    );

    const response: Inbox = {
      id: inbox.id,
      address: inbox.address,
      username: inbox.username,
      domain: inbox.domain.name,
      expiresAt: inbox.expiresAt.toISOString(),
      extendedAt: inbox.extendedAt?.toISOString() || null,
      emailCount: inbox._count.emails,
      unreadCount,
      createdAt: inbox.createdAt.toISOString(),
      remainingMinutes,
    };

    return successResponse(response);
  } catch (error) {
    console.error("[Inbox] Fetch error:", error);
    return errorResponse("Failed to fetch inbox", 500);
  }
}
