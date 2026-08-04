// ============================================================
// useInbox Hook
// ============================================================
// Manages inbox state: creation, email fetching (SWR polling),
// countdown timer, and inbox operations.
// ============================================================

"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import useSWR from "swr";
import { EmailListItem, EmailDetail } from "@/types/email";
import { Inbox } from "@/types/inbox";
import { DomainOption } from "@/types/domain";
import { POLL_INTERVAL } from "@/constants";

// ─── Fetcher for SWR ─────────────────────────────────────────
const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }
  const data = await res.json();
  if (!data.success) {
    throw new Error(data.error || "Request failed");
  }
  return data.data;
};

// ─── Main Inbox Hook ─────────────────────────────────────────
export function useInbox() {
  const [currentInbox, setCurrentInbox] = useState<Inbox | null>(null);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [domains, setDomains] = useState<DomainOption[]>([]);
  const [countdown, setCountdown] = useState<string>("--:--");
  const [isExpired, setIsExpired] = useState(false);
  const countdownRef = useRef<NodeJS.Timeout | null>(null);

  // ─── Load domains ─────────────────────────────────────────
  useEffect(() => {
    fetcher("/api/domain").then(setDomains).catch(console.error);
  }, []);

  // ─── Load saved inbox from localStorage ──────────────────
  useEffect(() => {
    const saved = localStorage.getItem("tempmail_inbox");
    if (saved) {
      try {
        const inbox = JSON.parse(saved) as Inbox;
        const expiresAt = new Date(inbox.expiresAt);
        if (expiresAt > new Date()) {
          setCurrentInbox(inbox);
        } else {
          localStorage.removeItem("tempmail_inbox");
        }
      } catch {
        localStorage.removeItem("tempmail_inbox");
      }
    }
  }, []);

  // ─── Countdown timer ─────────────────────────────────────
  useEffect(() => {
    if (!currentInbox) return;

    const updateCountdown = () => {
      const now = new Date();
      const exp = new Date(currentInbox.expiresAt);
      const diff = exp.getTime() - now.getTime();

      if (diff <= 0) {
        setCountdown("Expired");
        setIsExpired(true);
        if (countdownRef.current) clearInterval(countdownRef.current);
        return;
      }

      const mins = Math.floor(diff / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);
      setCountdown(`${mins}m ${secs}s`);
      setIsExpired(false);
    };

    updateCountdown();
    countdownRef.current = setInterval(updateCountdown, 1000);

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [currentInbox]);

  // ─── Fetch emails with SWR polling ───────────────────────
  const {
    data: emails,
    error: emailsError,
    isLoading: emailsLoading,
    mutate: refreshEmails,
  } = useSWR<EmailListItem[]>(
    currentInbox && !isExpired
      ? `/api/email?inboxId=${currentInbox.id}`
      : null,
    fetcher,
    {
      refreshInterval: isExpired ? 0 : POLL_INTERVAL,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 2000,
    }
  );

  // ─── Create new inbox ────────────────────────────────────
  const createInbox = useCallback(
    async (username?: string, domainId?: string) => {
      try {
        const res = await fetch("/api/inbox", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, domainId }),
        });
        const data = await res.json();
        if (!data.success) {
          throw new Error(data.error || "Failed to create inbox");
        }
        const inbox = data.data as Inbox;
        setCurrentInbox(inbox);
        setSelectedEmailId(null);
        setIsExpired(false);
        localStorage.setItem("tempmail_inbox", JSON.stringify(inbox));
        return inbox;
      } catch (error) {
        console.error("Failed to create inbox:", error);
        throw error;
      }
    },
    []
  );

  // ─── Extend inbox expiry ─────────────────────────────────
  const extendInbox = useCallback(async () => {
    if (!currentInbox) return;
    try {
      const res = await fetch("/api/inbox/extend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inboxId: currentInbox.id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      const updated = data.data as Inbox;
      setCurrentInbox(updated);
      setIsExpired(false);
      localStorage.setItem("tempmail_inbox", JSON.stringify(updated));
    } catch (error) {
      console.error("Failed to extend inbox:", error);
      throw error;
    }
  }, [currentInbox]);

  // ─── Fetch single email detail ───────────────────────────
  const fetchEmail = useCallback(
    async (emailId: string): Promise<EmailDetail | null> => {
      try {
        const data = await fetcher(`/api/email/${emailId}`);
        // Mark as read locally
        refreshEmails();
        return data as EmailDetail;
      } catch (error) {
        console.error("Failed to fetch email:", error);
        return null;
      }
    },
    [refreshEmails]
  );

  // ─── Delete single email ─────────────────────────────────
  const deleteEmail = useCallback(
    async (emailId: string) => {
      try {
        await fetch(`/api/email/${emailId}`, { method: "DELETE" });
        if (selectedEmailId === emailId) setSelectedEmailId(null);
        refreshEmails();
      } catch (error) {
        console.error("Failed to delete email:", error);
      }
    },
    [selectedEmailId, refreshEmails]
  );

  // ─── Delete all emails ───────────────────────────────────
  const deleteAllEmails = useCallback(async () => {
    if (!currentInbox) return;
    try {
      await fetch(`/api/email?inboxId=${currentInbox.id}`, {
        method: "DELETE",
      });
      setSelectedEmailId(null);
      refreshEmails();
    } catch (error) {
      console.error("Failed to delete all emails:", error);
    }
  }, [currentInbox, refreshEmails]);

  // ─── Copy inbox address ──────────────────────────────────
  const copyAddress = useCallback(async () => {
    if (!currentInbox) return;
    await navigator.clipboard.writeText(currentInbox.address);
  }, [currentInbox]);

  return {
    // State
    currentInbox,
    emails: emails || [],
    emailsLoading,
    emailsError,
    selectedEmailId,
    domains,
    countdown,
    isExpired,

    // Actions
    createInbox,
    extendInbox,
    fetchEmail,
    deleteEmail,
    deleteAllEmails,
    copyAddress,
    refreshEmails,
    setSelectedEmailId,
  };
}
