// ============================================================
// EmailList Component
// ============================================================
// Displays the list of received emails with search, filter,
// and selection capabilities. Shows loading skeletons.
// ============================================================

"use client";

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  MailOpen,
  Paperclip,
  Search,
  Trash2,
  RefreshCw,
  Inbox as InboxIcon,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { EmailListItem } from "@/types/email";
import { cn } from "@/lib/utils";

interface EmailListProps {
  emails: EmailListItem[];
  selectedEmailId: string | null;
  isLoading: boolean;
  onSelectEmail: (emailId: string) => void;
  onDeleteEmail: (emailId: string) => void;
  onDeleteAll: () => void;
  onRefresh: () => void;
}

export function EmailList({
  emails,
  selectedEmailId,
  isLoading,
  onSelectEmail,
  onDeleteEmail,
  onDeleteAll,
  onRefresh,
}: EmailListProps) {
  const [searchQuery, setSearchQuery] = useState("");

  // Filter emails by search query
  const filteredEmails = emails.filter((email) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      email.subject.toLowerCase().includes(q) ||
      email.from.address.toLowerCase().includes(q) ||
      (email.from.name?.toLowerCase().includes(q) ?? false) ||
      email.preview.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-2 p-3 border-b border-white/5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <Input
            placeholder="Search emails... ( / )"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-8 text-sm bg-white/5 border-white/10"
          />
        </div>
        <TooltipButton
          icon={<RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />}
          label="Refresh (R)"
          onClick={onRefresh}
        />
        <TooltipButton
          icon={<Trash2 className="w-4 h-4" />}
          label="Delete all (A)"
          onClick={onDeleteAll}
          variant="destructive"
          disabled={emails.length === 0}
        />
      </div>

      {/* Email List */}
      <ScrollArea className="flex-1">
        {isLoading && emails.length === 0 ? (
          <EmailListSkeleton />
        ) : filteredEmails.length === 0 ? (
          <EmptyState hasSearch={!!searchQuery} />
        ) : (
          <div className="divide-y divide-white/5">
            <AnimatePresence initial={false}>
              {filteredEmails.map((email, index) => (
                <motion.div
                  key={email.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: index * 0.03 }}
                >
                  <EmailItem
                    email={email}
                    isSelected={email.id === selectedEmailId}
                    onSelect={() => onSelectEmail(email.id)}
                    onDelete={() => onDeleteEmail(email.id)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </ScrollArea>

      {/* Footer count */}
      <div className="flex items-center justify-between px-3 py-2 border-t border-white/5 text-xs text-white/30">
        <span>{filteredEmails.length} email{filteredEmails.length !== 1 ? "s" : ""}</span>
        {emails.length > 0 && (
          <span>{emails.filter((e) => !e.isRead).length} unread</span>
        )}
      </div>
    </div>
  );
}

// ─── Single Email Item ──────────────────────────────────────
function EmailItem({
  email,
  isSelected,
  onSelect,
  onDelete,
}: {
  email: EmailListItem;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        "w-full text-left px-4 py-3 transition-all duration-150 hover:bg-white/5 group relative",
        isSelected && "bg-violet-500/10 border-l-2 border-violet-500",
        !email.isRead && "bg-white/[0.02]"
      )}
    >
      {/* Unread indicator */}
      {!email.isRead && (
        <div className="absolute left-1 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-violet-400" />
      )}

      <div className="flex items-start gap-3 ml-2">
        {/* Icon */}
        <div className={cn(
          "mt-0.5 shrink-0",
          email.isRead ? "text-white/20" : "text-violet-400"
        )}>
          {email.isRead ? (
            <MailOpen className="w-5 h-5" />
          ) : (
            <Mail className="w-5 h-5" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className={cn(
              "text-sm truncate",
              email.isRead ? "text-white/50" : "text-white font-medium"
            )}>
              {email.from.name || email.from.address}
            </span>
            <span className="text-xs text-white/30 shrink-0">
              {email.timeAgo}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={cn(
              "text-sm truncate flex-1",
              email.isRead ? "text-white/30" : "text-white/70"
            )}>
              {email.subject}
            </span>
            {email.hasAttachments && (
              <Paperclip className="w-3.5 h-3.5 text-white/30 shrink-0" />
            )}
          </div>
          {email.preview && (
            <p className="text-xs text-white/20 truncate mt-0.5">
              {email.preview}
            </p>
          )}
        </div>
      </div>

      {/* Delete button on hover */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-md hover:bg-red-500/20 text-white/30 hover:text-red-400"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </button>
  );
}

// ─── Empty State ─────────────────────────────────────────────
function EmptyState({ hasSearch }: { hasSearch: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-4">
        <InboxIcon className="w-8 h-8 text-white/20" />
      </div>
      <h3 className="text-white/50 font-medium mb-1">
        {hasSearch ? "No matching emails" : "Your inbox is empty"}
      </h3>
      <p className="text-sm text-white/30 max-w-[200px]">
        {hasSearch
          ? "Try a different search term"
          : "Emails will appear here when someone sends to your temp address"}
      </p>
    </div>
  );
}

// ─── Loading Skeleton ───────────────────────────────────────
function EmailListSkeleton() {
  return (
    <div className="divide-y divide-white/5">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="px-4 py-3 flex items-start gap-3">
          <Skeleton className="w-5 h-5 rounded shrink-0 mt-0.5" />
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-12" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Tooltip Button Helper ───────────────────────────────────
function TooltipButton({
  icon,
  label,
  onClick,
  variant = "ghost",
  disabled = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  variant?: "ghost" | "destructive";
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant={variant === "destructive" ? "ghost" : "ghost"}
          size="icon"
          className={cn(
            "h-8 w-8 shrink-0",
            variant === "destructive"
              ? "text-white/40 hover:text-red-400 hover:bg-red-500/10"
              : "text-white/40 hover:text-white"
          )}
          onClick={onClick}
          disabled={disabled}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

// Need to import Tooltip components
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
