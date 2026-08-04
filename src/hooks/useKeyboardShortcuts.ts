// ============================================================
// useKeyboardShortcuts Hook
// ============================================================
// Registers global keyboard shortcuts for power users.
// ============================================================

"use client";

import { useEffect, useCallback } from "react";
import { SHORTCUTS } from "@/constants";

interface ShortcutHandlers {
  onRefresh?: () => void;
  onCopyEmail?: () => void;
  onDeleteEmail?: () => void;
  onDeleteAll?: () => void;
  onClose?: () => void;
  onNextEmail?: () => void;
  onPrevEmail?: () => void;
  onSearch?: () => void;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in input/textarea
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        // Only Escape works in inputs
        if (e.key === "Escape" && handlers.onClose) {
          handlers.onClose();
        }
        return;
      }

      switch (e.key.toLowerCase()) {
        case SHORTCUTS.REFRESH:
          e.preventDefault();
          handlers.onRefresh?.();
          break;
        case SHORTCUTS.COPY_EMAIL:
          e.preventDefault();
          handlers.onCopyEmail?.();
          break;
        case SHORTCUTS.DELETE_EMAIL:
          e.preventDefault();
          handlers.onDeleteEmail?.();
          break;
        case SHORTCUTS.DELETE_ALL:
          e.preventDefault();
          handlers.onDeleteAll?.();
          break;
        case SHORTCUTS.CLOSE:
          e.preventDefault();
          handlers.onClose?.();
          break;
        case SHORTCUTS.NEXT_EMAIL:
          e.preventDefault();
          handlers.onNextEmail?.();
          break;
        case SHORTCUTS.PREV_EMAIL:
          e.preventDefault();
          handlers.onPrevEmail?.();
          break;
        case SHORTCUTS.SEARCH:
          e.preventDefault();
          handlers.onSearch?.();
          break;
      }
    },
    [handlers]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);
}
