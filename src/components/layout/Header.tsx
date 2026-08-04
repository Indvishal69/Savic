// ============================================================
// Header Component
// ============================================================
// Top navigation bar with logo, keyboard shortcut hints,
// and status indicators.
// ============================================================

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Zap, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SHORTCUTS } from "@/constants";

export function Header() {
  return (
    <header className="flex items-center justify-between px-4 md:px-6 py-3 border-b border-white/5 bg-white/[0.02] backdrop-blur-xl sticky top-0 z-50">
      {/* Logo */}
      <Link href="/" className="flex items-center gap-2.5 group">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-violet-500/25 group-hover:shadow-violet-500/40 transition-shadow">
          <Zap className="w-4.5 h-4.5 text-white" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white leading-none">
            Temp<span className="gradient-text">Mail</span>
          </h1>
          <p className="text-[10px] text-white/30 leading-none mt-0.5">PRO</p>
        </div>
      </Link>

      {/* Right side */}
      <div className="flex items-center gap-2">
        <ShortcutDialog />
        <StatusIndicator />
      </div>
    </header>
  );
}

// ─── Keyboard Shortcuts Dialog ───────────────────────────────
function ShortcutDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-white/30 hover:text-white">
          <Keyboard className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-4">
          {[
            { key: SHORTCUTS.REFRESH.toUpperCase(), action: "Refresh inbox" },
            { key: SHORTCUTS.COPY_EMAIL.toUpperCase(), action: "Copy email address" },
            { key: SHORTCUTS.DELETE_EMAIL.toUpperCase(), action: "Delete selected email" },
            { key: SHORTCUTS.DELETE_ALL.toUpperCase(), action: "Delete all emails" },
            { key: "Esc", action: "Close email / panel" },
            { key: SHORTCUTS.NEXT_EMAIL.toUpperCase(), action: "Next email" },
            { key: SHORTCUTS.PREV_EMAIL.toUpperCase(), action: "Previous email" },
            { key: SHORTCUTS.SEARCH, action: "Focus search" },
          ].map((s) => (
            <div key={s.key} className="flex items-center justify-between">
              <span className="text-sm text-white/60">{s.action}</span>
              <kbd className="px-2 py-0.5 rounded bg-white/10 text-xs font-mono text-white/70 border border-white/10">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Status Indicator ────────────────────────────────────────
function StatusIndicator() {
  const [stats, setStats] = useState<{ activeInboxes: number } | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setStats(d.data);
      })
      .catch(() => {});
  }, []);

  return (
    <Badge variant="secondary" className="gap-1.5 text-xs px-2">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
      {stats ? `${stats.activeInboxes} active` : "Online"}
    </Badge>
  );
}
