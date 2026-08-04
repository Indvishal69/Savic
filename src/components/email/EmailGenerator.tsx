// ============================================================
// EmailGenerator Component
// ============================================================
// The hero component: generates a new temp email address.
// Shows the email address prominently with copy button,
// domain selector, and custom username input.
// ============================================================

"use client";

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Copy,
  Check,
  RefreshCw,
  ChevronDown,
  Timer,
  Zap,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DomainOption } from "@/types/domain";
import { Inbox } from "@/types/inbox";
import { cn } from "@/lib/utils";
import { ANIMATIONS } from "@/constants";

interface EmailGeneratorProps {
  currentInbox: Inbox | null;
  domains: DomainOption[];
  isExpired: boolean;
  countdown: string;
  onCreateInbox: (username?: string, domainId?: string) => Promise<Inbox>;
  onCopyAddress: () => Promise<void>;
  onExtendInbox: () => Promise<void>;
}

export function EmailGenerator({
  currentInbox,
  domains,
  isExpired,
  countdown,
  onCreateInbox,
  onCopyAddress,
  onExtendInbox,
}: EmailGeneratorProps) {
  const [copied, setCopied] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [customUsername, setCustomUsername] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<string>("");

  // ─── Copy to clipboard ─────────────────────────────────
  const handleCopy = useCallback(async () => {
    await onCopyAddress();
    setCopied(true);
    setTimeout(() => setCopied(false), ANIMATIONS.COPIED_FEEDBACK);
  }, [onCopyAddress]);

  // ─── Generate new inbox ────────────────────────────────
  const handleGenerate = useCallback(
    async (username?: string, domainId?: string) => {
      setIsCreating(true);
      try {
        await onCreateInbox(username || undefined, domainId || undefined);
        setCustomUsername("");
      } catch (err) {
        console.error("Failed to create inbox:", err);
      } finally {
        setIsCreating(false);
      }
    },
    [onCreateInbox]
  );

  return (
    <div className="relative">
      {/* Background glow effect */}
      <div className="absolute -inset-4 bg-gradient-to-r from-violet-600/20 via-indigo-600/20 to-purple-600/20 blur-3xl rounded-3xl pointer-events-none" />

      <div className="relative rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 md:p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-violet-500/30">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Your Temp Email</h2>
              <p className="text-sm text-white/40">Instant disposable inbox</p>
            </div>
          </div>

          {/* Countdown timer */}
          {currentInbox && !isExpired && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-2"
            >
              <Badge variant={currentInbox.remainingMinutes < 10 ? "destructive" : "secondary"} className="gap-1.5 px-3 py-1">
                <Timer className="w-3.5 h-3.5" />
                <span className="font-mono text-xs">{countdown}</span>
              </Badge>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-white/50 hover:text-white"
                    onClick={onExtendInbox}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Extend by 30 min</TooltipContent>
              </Tooltip>
            </motion.div>
          )}
        </div>

        {/* Email address display */}
        <AnimatePresence mode="wait">
          {currentInbox && !isExpired ? (
            <motion.div
              key={currentInbox.address}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {/* Email address */}
              <div className="flex items-center gap-2 p-4 rounded-xl bg-black/30 border border-white/5">
                <span className="text-xl md:text-2xl font-mono font-bold text-white flex-1 truncate">
                  {currentInbox.address}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      onClick={handleCopy}
                    >
                      <AnimatePresence mode="wait">
                        {copied ? (
                          <motion.div
                            key="check"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                          >
                            <Check className="w-5 h-5 text-emerald-400" />
                          </motion.div>
                        ) : (
                          <motion.div
                            key="copy"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                          >
                            <Copy className="w-5 h-5 text-white/60" />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{copied ? "Copied!" : "Copy email"}</TooltipContent>
                </Tooltip>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleGenerate()}
                  disabled={isCreating}
                >
                  <RefreshCw className={cn("w-4 h-4 mr-2", isCreating && "animate-spin")} />
                  New Address
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCustom(!showCustom)}
                >
                  <Pencil className="w-4 h-4 mr-2" />
                  Custom
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="generate"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {isExpired && (
                <div className="text-amber-400 text-sm mb-2 flex items-center gap-2">
                  <Timer className="w-4 h-4" />
                  Your inbox has expired. Generate a new one!
                </div>
              )}
              <Button
                size="lg"
                className="w-full text-base"
                onClick={() => handleGenerate()}
                disabled={isCreating}
              >
                <Zap className={cn("w-5 h-5 mr-2", isCreating && "animate-spin")} />
                {isCreating ? "Creating..." : "Generate Temp Email"}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Custom username panel */}
        <AnimatePresence>
          {showCustom && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-4 p-4 rounded-xl bg-white/5 border border-white/5 space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      placeholder="Enter custom username"
                      value={customUsername}
                      onChange={(e) => setCustomUsername(e.target.value.toLowerCase())}
                      className="h-10"
                    />
                  </div>
                  <div className="w-48">
                    <Select value={selectedDomain} onValueChange={setSelectedDomain}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="@domain" />
                      </SelectTrigger>
                      <SelectContent>
                        {domains.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="w-full"
                  onClick={() => handleGenerate(customUsername, selectedDomain)}
                  disabled={!customUsername || customUsername.length < 3 || isCreating}
                >
                  Create Custom Address
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
