"use client";

import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowSquareOut,
  BookOpenText,
  CalendarCheck,
  CheckCircle,
  Warning,
  X,
} from "@phosphor-icons/react";
import { SERVICE_LIST, SERVICE_MAP } from "@/lib/constants";
import type { OfficialSource, ServiceCategory } from "@/lib/types";
import { cn, extractDomain, formatVerifiedDate } from "@/lib/utils";

interface OfficialSourcesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sources: OfficialSource[];
}

const FILTER_TABS: { id: "all" | ServiceCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "cnic", label: "CNIC" },
  { id: "passport", label: "Passport" },
  { id: "vehicle", label: "Vehicle" },
  { id: "domicile", label: "Domicile" },
];

export function OfficialSourcesDrawer({
  open,
  onOpenChange,
  sources,
}: OfficialSourcesDrawerProps) {
  const [filter, setFilter] = useState<"all" | ServiceCategory>("all");

  const filtered =
    filter === "all"
      ? sources
      : sources.filter((s) => s.service_category === filter);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <BookOpenText size={20} weight="duotone" aria-hidden="true" />
              </span>
              <div>
                <Dialog.Title className="font-display text-base font-bold text-foreground">
                  Official Sources & Verification
                </Dialog.Title>
                <Dialog.Description className="text-xs text-muted-foreground">
                  Every GovGuide answer is grounded exclusively in these verified
                  government guides (`GET /api/sources`).
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close official sources drawer"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5 border-b border-border bg-surface-muted/45 px-5 py-3">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "min-h-9 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  filter === tab.id
                    ? "bg-accent text-accent-foreground"
                    : "border border-border bg-surface text-foreground hover:bg-surface-muted"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Sources List */}
          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {sources.length === 0 && (
              <div className="space-y-3">
                <p className="rounded-xl border border-border bg-background/55 p-4 text-sm text-muted-foreground">
                  The verified source list is not loaded yet (the server may be waking up). Close and
                  reopen this panel in a few seconds. Meanwhile, these are the official portals:
                </p>
                {SERVICE_LIST.filter((svc) => filter === "all" || svc.id === filter).map((svc) => (
                  <a
                    key={svc.id}
                    href={svc.officialPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl border border-border bg-background/55 p-3.5 text-sm transition-colors hover:border-accent hover:bg-accent-soft/35"
                  >
                    <span className="font-display font-bold text-foreground">{svc.shortTitle}</span>
                    <span className="mt-1 flex items-center gap-1 font-mono text-[11px] text-accent">
                      {extractDomain(svc.officialPortalUrl)}
                      <ArrowSquareOut size={13} weight="bold" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            )}
            {filtered.map((src) => {
              const isActive = src.status === "active";
              return (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl border border-border bg-background/55 p-3.5 transition-colors hover:border-accent hover:bg-accent-soft/35"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-bold text-foreground">
                      {SERVICE_MAP[src.service_category].shortTitle}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold",
                        isActive
                          ? "bg-accent-soft text-accent"
                          : "bg-warning-soft text-warning"
                      )}
                    >
                      {isActive ? (
                        <CheckCircle size={12} weight="fill" aria-hidden="true" />
                      ) : (
                        <Warning size={12} weight="fill" aria-hidden="true" />
                      )}
                      {isActive ? "Active" : "Cached Snapshot"}
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-sm font-bold text-foreground">
                    {src.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-accent">
                      <span>{extractDomain(src.url)}</span>
                      <ArrowSquareOut size={13} weight="bold" aria-hidden="true" />
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      <CalendarCheck size={13} weight="bold" aria-hidden="true" />
                      {formatVerifiedDate(src.last_verified_at)}
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
