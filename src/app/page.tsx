// ============================================================
// Main Inbox Page (/)
// ============================================================
// The primary page of the app. Shows the email generator,
// email list, and email viewer in a responsive layout.
// ============================================================

"use client";

import React, { useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Header } from "@/components/layout/Header";
import { EmailGenerator } from "@/components/email/EmailGenerator";
import { EmailList } from "@/components/email/EmailList";
import { EmailViewer } from "@/components/email/EmailViewer";
import { useInbox } from "@/hooks/useInbox";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { EmailDetail } from "@/types/email";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function InboxPage() {
  const {
    currentInbox,
    emails,
    emailsLoading,
    emailsError,
    selectedEmailId,
    domains,
    countdown,
    isExpired,
    createInbox,
    extendInbox,
    fetchEmail,
    deleteEmail,
    deleteAllEmails,
    copyAddress,
    refreshEmails,
    setSelectedEmailId,
  } = useInbox();

  const [selectedEmail, setSelectedEmail] = React.useState<EmailDetail | null>(null);
  const [emailLoading, setEmailLoading] = React.useState(false);
  const [showMobileViewer, setShowMobileViewer] = React.useState(false);

  // ─── Select & load email detail ────────────────────────
  const handleSelectEmail = useCallback(
    async (emailId: string) => {
      setSelectedEmailId(emailId);
      setEmailLoading(true);
      setShowMobileViewer(true);
      try {
        const detail = await fetchEmail(emailId);
        setSelectedEmail(detail);
      } catch {
        toast.error("Failed to load email");
      } finally {
        setEmailLoading(false);
      }
    },
    [fetchEmail, setSelectedEmailId]
  );

  // ─── Delete email ──────────────────────────────────────
  const handleDeleteEmail = useCallback(
    async (emailId: string) => {
      await deleteEmail(emailId);
      if (selectedEmailId === emailId) {
        setSelectedEmail(null);
        setSelectedEmailId(null);
        setShowMobileViewer(false);
      }
      toast.success("Email deleted");
    },
    [deleteEmail, selectedEmailId, setSelectedEmailId]
  );

  // ─── Delete all emails ─────────────────────────────────
  const handleDeleteAll = useCallback(async () => {
    if (emails.length === 0) return;
    await deleteAllEmails();
    setSelectedEmail(null);
    setSelectedEmailId(null);
    toast.success("All emails deleted");
  }, [deleteAllEmails, emails.length, setSelectedEmailId]);

  // ─── Copy email address ────────────────────────────────
  const handleCopy = useCallback(async () => {
    await copyAddress();
    toast.success("Email address copied!");
  }, [copyAddress]);

  // ─── Extend inbox ──────────────────────────────────────
  const handleExtend = useCallback(async () => {
    try {
      await extendInbox();
      toast.success("Inbox extended by 30 minutes");
    } catch {
      toast.error("Failed to extend inbox");
    }
  }, [extendInbox]);

  // ─── Keyboard shortcuts ────────────────────────────────
  useKeyboardShortcuts({
    onRefresh: () => refreshEmails(),
    onCopyEmail: () => currentInbox && handleCopy(),
    onDeleteEmail: () => selectedEmailId && handleDeleteEmail(selectedEmailId),
    onDeleteAll: handleDeleteAll,
    onClose: () => {
      setSelectedEmail(null);
      setSelectedEmailId(null);
      setShowMobileViewer(false);
    },
  });

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />

      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Email Generator */}
        <div className="px-4 md:px-6 py-4 shrink-0">
          <EmailGenerator
            currentInbox={currentInbox}
            domains={domains}
            isExpired={isExpired}
            countdown={countdown}
            onCreateInbox={createInbox}
            onCopyAddress={handleCopy}
            onExtendInbox={handleExtend}
          />
        </div>

        {/* Inbox Area */}
        {currentInbox && !isExpired && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="flex-1 flex overflow-hidden px-4 md:px-6 pb-4"
          >
            {/* Email List Panel */}
            <div
              className={cn(
                "w-full md:w-96 lg:w-[420px] shrink-0 rounded-l-2xl border border-white/10 bg-white/[0.02] backdrop-blur-xl overflow-hidden",
                showMobileViewer && "hidden md:block"
              )}
            >
              <EmailList
                emails={emails}
                selectedEmailId={selectedEmailId}
                isLoading={emailsLoading}
                onSelectEmail={handleSelectEmail}
                onDeleteEmail={handleDeleteEmail}
                onDeleteAll={handleDeleteAll}
                onRefresh={() => refreshEmails()}
              />
            </div>

            {/* Email Viewer Panel */}
            <div
              className={cn(
                "flex-1 rounded-r-2xl border border-l-0 border-white/10 bg-white/[0.02] backdrop-blur-xl overflow-hidden",
                !showMobileViewer && "hidden md:block"
              )}
            >
              {/* Mobile back button */}
              {showMobileViewer && (
                <div className="md:hidden px-4 py-2 border-b border-white/5">
                  <button
                    onClick={() => {
                      setShowMobileViewer(false);
                      setSelectedEmail(null);
                    }}
                    className="text-sm text-violet-400 hover:text-violet-300"
                  >
                    ← Back to inbox
                  </button>
                </div>
              )}

              <AnimatePresence mode="wait">
                <EmailViewer
                  key={selectedEmailId || "empty"}
                  email={selectedEmail}
                  isLoading={emailLoading}
                  onClose={() => {
                    setSelectedEmail(null);
                    setSelectedEmailId(null);
                    setShowMobileViewer(false);
                  }}
                  onDelete={handleDeleteEmail}
                />
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* Landing section when no inbox */}
        {!currentInbox && (
          <LandingSection />
        )}
      </main>
    </div>
  );
}

// ─── Landing Section (shown when no inbox is active) ─────────
function LandingSection() {
  const features = [
    { icon: "⚡", title: "Instant Generation", desc: "Get a working email address in milliseconds" },
    { icon: "🔒", title: "Privacy First", desc: "No registration, no tracking, no personal data" },
    { icon: "🗑️", title: "Auto-Expiry", desc: "Emails self-destruct after 45 minutes" },
    { icon: "📨", title: "Real Emails", desc: "Receive actual emails from any sender" },
    { icon: "📎", title: "Attachments", desc: "Full support for files up to 25MB" },
    { icon: "⚡", title: "Real-time", desc: "Inbox updates automatically every 3.5 seconds" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.3 }}
      className="flex-1 px-4 md:px-6 pb-8"
    >
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            How it <span className="gradient-text">Works</span>
          </h2>
          <p className="text-white/40 max-w-md mx-auto">
            Get a disposable email address instantly. Use it anywhere you need to protect your real inbox.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + i * 0.1 }}
              className="p-5 rounded-2xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors group"
            >
              <div className="text-2xl mb-3">{feature.icon}</div>
              <h3 className="text-white font-medium mb-1">{feature.title}</h3>
              <p className="text-sm text-white/30">{feature.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
