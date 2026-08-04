// ============================================================
// EmailViewer Component
// ============================================================
// Full email viewer with HTML rendering, plain text, headers,
// and raw MIME tabs. Includes attachment preview & download.
// ============================================================

"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Reply,
  Download,
  Trash2,
  Clock,
  Paperclip,
  FileText,
  Code,
  Eye,
  FileDown,
  User,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { EmailDetail, EmailAttachment } from "@/types/email";
import { cn, formatBytes, formatDuration } from "@/lib/utils";

interface EmailViewerProps {
  email: EmailDetail | null;
  isLoading: boolean;
  onClose: () => void;
  onDelete: (emailId: string) => void;
}

export function EmailViewer({
  email,
  isLoading,
  onClose,
  onDelete,
}: EmailViewerProps) {
  const [showReplyEditor, setShowReplyEditor] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // ─── Download email as .eml ─────────────────────────────
  const handleDownloadEml = useCallback(() => {
    if (!email) return;
    const emlContent = email.rawMime || buildEml(email);
    const blob = new Blob([emlContent], { type: "message/rfc822" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${email.subject.replace(/[^a-z0-9]/gi, "_")}.eml`;
    a.click();
    URL.revokeObjectURL(url);
  }, [email]);

  // ─── Download single attachment ─────────────────────────
  const handleDownloadAttachment = useCallback(
    async (attachment: EmailAttachment) => {
      try {
        const res = await fetch(`/api/email/${email?.id}/attachment/${attachment.id}`);
        const data = await res.json();
        if (data.success && data.data.content) {
          const binary = atob(data.data.content);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: data.data.contentType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = attachment.filename;
          a.click();
          URL.revokeObjectURL(url);
        }
      } catch (err) {
        console.error("Failed to download attachment:", err);
      }
    },
    [email]
  );

  if (!email && !isLoading) {
    return <EmptyViewer />;
  }

  if (isLoading || !email) {
    return <ViewerSkeleton />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="flex flex-col h-full"
    >
      {/* Header */}
      <div className="flex items-start justify-between p-4 border-b border-white/5">
        <div className="flex-1 min-w-0 mr-4">
          <h2 className="text-lg font-semibold text-white truncate">
            {email.subject}
          </h2>
          <div className="flex items-center gap-3 mt-1 text-sm text-white/40">
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center text-xs text-white font-medium">
                {(email.from.name || email.from.address)[0]?.toUpperCase()}
              </div>
              <span className="text-white/70">{email.from.name || email.from.address}</span>
              {email.from.name && (
                <span className="text-white/30 hidden sm:inline">
                  &lt;{email.from.address}&gt;
                </span>
              )}
            </div>
            <span className="text-white/20">•</span>
            <span>{email.timeAgo}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-white/40 hover:text-white"
            onClick={() => setShowReplyEditor(!showReplyEditor)}
          >
            <Reply className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-white/40 hover:text-white"
            onClick={handleDownloadEml}
          >
            <Download className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-white/40 hover:text-red-400"
            onClick={() => onDelete(email.id)}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-white/40 hover:text-white"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Fake Reply Editor */}
      <AnimatePresence>
        {showReplyEditor && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-b border-white/5"
          >
            <div className="p-4 bg-white/[0.02]">
              <div className="flex items-center gap-2 mb-2 text-sm text-white/50">
                <Reply className="w-4 h-4" />
                <span>Replying to {email.from.address}</span>
              </div>
              <textarea
                placeholder="Write your reply... (this is for fun, the email won't be sent)"
                className="w-full h-24 rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white placeholder:text-white/20 resize-none focus:outline-none focus:ring-2 focus:ring-violet-500/50"
              />
              <div className="flex justify-end gap-2 mt-2">
                <Button variant="ghost" size="sm" onClick={() => setShowReplyEditor(false)}>
                  Cancel
                </Button>
                <Button size="sm" disabled>
                  Send (Demo Only)
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Attachments bar */}
      {email.attachments.length > 0 && (
        <div className="flex items-center gap-2 px-4 py-2 border-b border-white/5 overflow-x-auto">
          <Paperclip className="w-4 h-4 text-white/30 shrink-0" />
          {email.attachments.map((att) => (
            <button
              key={att.id}
              onClick={() => handleDownloadAttachment(att)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors text-xs text-white/60 hover:text-white shrink-0"
            >
              <FileIcon contentType={att.contentType} />
              <span className="truncate max-w-[120px]">{att.filename}</span>
              <span className="text-white/20">{formatBytes(att.size)}</span>
            </button>
          ))}
        </div>
      )}

      {/* Email Content Tabs */}
      <Tabs defaultValue="html" className="flex-1 flex flex-col min-h-0">
        <div className="px-4 pt-2 border-b border-white/5">
          <TabsList className="bg-white/5 h-8">
            <TabsTrigger value="html" className="text-xs gap-1.5 px-3">
              <Eye className="w-3.5 h-3.5" /> HTML
            </TabsTrigger>
            <TabsTrigger value="text" className="text-xs gap-1.5 px-3">
              <FileText className="w-3.5 h-3.5" /> Text
            </TabsTrigger>
            <TabsTrigger value="headers" className="text-xs gap-1.5 px-3">
              <Code className="w-3.5 h-3.5" /> Headers
            </TabsTrigger>
            <TabsTrigger value="raw" className="text-xs gap-1.5 px-3">
              <FileDown className="w-3.5 h-3.5" /> Raw
            </TabsTrigger>
          </TabsList>
        </div>

        {/* HTML Tab */}
        <TabsContent value="html" className="flex-1 mt-0 overflow-hidden">
          <ScrollArea className="h-full">
            <div className="p-4">
              {email.htmlContent ? (
                <iframe
                  ref={iframeRef}
                  srcDoc={email.htmlContent}
                  className="w-full min-h-[400px] rounded-lg border border-white/5 bg-white"
                  sandbox="allow-same-origin"
                  title="Email HTML content"
                  onLoad={(e) => {
                    // Auto-resize iframe to content height
                    const iframe = e.currentTarget;
                    try {
                      const body = iframe.contentDocument?.body;
                      if (body) {
                        iframe.style.height = `${body.scrollHeight + 20}px`;
                      }
                    } catch {
                      // Cross-origin fallback
                    }
                  }}
                />
              ) : (
                <pre className="text-sm text-white/70 whitespace-pre-wrap font-mono">
                  {email.textContent || "No content"}
                </pre>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Plain Text Tab */}
        <TabsContent value="text" className="flex-1 mt-0 overflow-hidden">
          <ScrollArea className="h-full">
            <pre className="p-4 text-sm text-white/70 whitespace-pre-wrap font-mono leading-relaxed">
              {email.textContent || email.textBody || "No plain text content"}
            </pre>
          </ScrollArea>
        </TabsContent>

        {/* Headers Tab */}
        <TabsContent value="headers" className="flex-1 mt-0 overflow-hidden">
          <ScrollArea className="h-full">
            <div className="p-4 space-y-1">
              {email.headers.map((header, i) => (
                <div key={i} className="flex text-sm font-mono">
                  <span className="text-violet-400 shrink-0 w-40 truncate">
                    {header.key}:
                  </span>
                  <span className="text-white/60 break-all">
                    {header.value}
                  </span>
                </div>
              ))}
              {email.headers.length === 0 && (
                <p className="text-white/30 text-sm">No headers available</p>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Raw MIME Tab */}
        <TabsContent value="raw" className="flex-1 mt-0 overflow-hidden">
          <ScrollArea className="h-full">
            <pre className="p-4 text-xs text-white/50 whitespace-pre-wrap font-mono leading-relaxed">
              {email.rawMime || "Raw MIME content not available for this email"}
            </pre>
          </ScrollArea>
        </TabsContent>
      </Tabs>

      {/* Footer info */}
      <div className="flex items-center justify-between px-4 py-2 border-t border-white/5 text-xs text-white/20">
        <span>Size: {formatBytes(email.totalSize)}</span>
        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>Expires in {formatDuration(
            (new Date(email.expiresAt).getTime() - Date.now()) / (1000 * 60)
          )}</span>
        </div>
      </div>
    </motion.div>
  );
}

// ─── File icon based on content type ─────────────────────────
function FileIcon({ contentType }: { contentType: string }) {
  if (contentType.startsWith("image/")) return <Eye className="w-3.5 h-3.5" />;
  if (contentType.includes("pdf")) return <FileText className="w-3.5 h-3.5" />;
  return <Paperclip className="w-3.5 h-3.5" />;
}

// ─── Empty Viewer State ─────────────────────────────────────
function EmptyViewer() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8">
      <div className="w-20 h-20 rounded-2xl bg-white/5 flex items-center justify-center mb-4">
        <Mail className="w-10 h-10 text-white/10" />
      </div>
      <h3 className="text-white/30 text-lg font-medium mb-2">
        Select an email to read
      </h3>
      <p className="text-white/20 text-sm max-w-[240px]">
        Choose an email from the list on the left to view its contents
      </p>
    </div>
  );
}

// ─── Loading Skeleton ───────────────────────────────────────
function ViewerSkeleton() {
  return (
    <div className="p-6 space-y-4">
      <Skeleton className="h-6 w-3/4" />
      <div className="flex items-center gap-3">
        <Skeleton className="w-8 h-8 rounded-full" />
        <div className="space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>
      <Skeleton className="h-px w-full" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-4/6" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

// Import Mail icon for EmptyViewer
import { Mail } from "lucide-react";

// ─── Build .eml content from parsed email ────────────────────
function buildEml(email: EmailDetail): string {
  const lines = [
    `From: ${email.from.name ? `"${email.from.name}" ` : ""}<${email.from.address}>`,
    `To: ${email.to}`,
    `Subject: ${email.subject}`,
    `Date: ${new Date(email.receivedAt).toUTCString()}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/html; charset=UTF-8`,
    "",
    email.htmlBody || email.textBody || "",
  ];
  return lines.join("\r\n");
}
