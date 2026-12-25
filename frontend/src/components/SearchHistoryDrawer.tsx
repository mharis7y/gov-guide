"use client";

import React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowRight,
  ClockCounterClockwise,
  ShieldCheck,
  X,
} from "@phosphor-icons/react";
import type { SearchHistoryItem } from "@/lib/types";
import { formatVerifiedDate } from "@/lib/utils";

interface SearchHistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: SearchHistoryItem[];
  loading: boolean;
  userEmail?: string | null;
  onOpenAuth?: () => void;
  onSelectHistory: (item: SearchHistoryItem) => void;
}

export function SearchHistoryDrawer({
  open,
  onOpenChange,
  items,
  loading,
  userEmail,
  onOpenAuth,
  onSelectHistory,
}: SearchHistoryDrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-0 right-0 z-50 flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <ClockCounterClockwise size={20} weight="duotone" aria-hidden="true" />
              </span>
              <div>
                <Dialog.Title className="font-display text-base font-extrabold text-foreground">
                  Search History
                </Dialog.Title>
                <Dialog.Description className="text-xs text-muted-foreground">
                  Reopen saved checklists without using extra AI quota.
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close search history"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X size={18} weight="bold" />
              </button>
            </Dialog.Close>
          </div>

          <div className="border-b border-border bg-surface-muted/50 px-5 py-3 text-xs">
            {userEmail ? (
              <p className="text-muted-foreground">
                Synced to account:{" "}
                <strong className="font-semibold text-foreground">{userEmail}</strong>
              </p>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  Guest session — sign in to sync history across devices
                </span>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false);
                      onOpenAuth();
                    }}
                    className="shrink-0 cursor-pointer rounded-lg bg-accent px-2.5 py-1 font-bold text-accent-foreground hover:bg-accent-hover"
                  >
                    Sign In
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-xl border border-border bg-surface-muted/60"
                  />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center">
                <ClockCounterClockwise
                  size={32}
                  className="mx-auto mb-2 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-foreground">
                  No saved searches yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Your verified procedures and document checklists will appear here automatically.
                </p>
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectHistory(item);
                    onOpenChange(false);
                  }}
                  className="group w-full cursor-pointer rounded-xl border border-border bg-background p-3.5 text-left transition-all hover:border-accent/50 hover:bg-surface-muted/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-bold text-accent uppercase">
                      <ShieldCheck size={12} weight="fill" aria-hidden="true" />
                      {item.department_slug || "general"}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {formatVerifiedDate(item.created_at.slice(0, 10))}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold text-foreground group-hover:text-accent">
                    {item.query_text}
                  </p>
                  <div className="mt-2 flex items-center gap-1 text-xs font-semibold text-accent">
                    <span>Open saved checklist</span>
                    <ArrowRight
                      size={13}
                      weight="bold"
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </div>
                </button>
              ))
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
