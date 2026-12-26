"use client";

import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { CircleNotch } from "@phosphor-icons/react";

// The free Render server sleeps after 15 minutes idle and needs 30-50 s to wake up (SRS NFR-01).
// After this many seconds with no answer we tell the citizen why it is slow.
const WAKE_MESSAGE_AFTER_SECONDS = 6;

export function ColdStartLoader() {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setWaking(true), WAKE_MESSAGE_AFTER_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <motion.section
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22 }}
      className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <CircleNotch size={22} weight="bold" className="animate-spin" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="font-display text-sm font-bold text-foreground sm:text-base">
            {waking ? "Waking up verification server..." : "Searching verified official guides..."}
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
            {waking
              ? "The free server was asleep. This can take up to a minute the first time. Please keep this page open."
              : "Checking active official portals, required document checklists, and source verification dates."}
          </p>
        </div>
      </div>

      {/* Calm indeterminate progress rail */}
      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
        <motion.div
          className="h-full w-1/3 rounded-full bg-accent"
          animate={{ x: ["-100%", "320%"] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      {/* Structured Answer Skeleton (matches AnswerCard layout to prevent CLS) */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12" aria-hidden="true">
        <div className="space-y-3 lg:col-span-7">
          <div className="h-4 w-44 animate-pulse rounded bg-surface-muted" />
          <div className="h-16 w-full animate-pulse rounded-xl bg-surface-muted/80" />
          <div className="h-16 w-full animate-pulse rounded-xl bg-surface-muted/60" />
          <div className="h-16 w-11/12 animate-pulse rounded-xl bg-surface-muted/50" />
        </div>
        <div className="space-y-3 lg:col-span-5">
          <div className="h-4 w-40 animate-pulse rounded bg-surface-muted" />
          <div className="h-12 w-full animate-pulse rounded-xl bg-surface-muted/80" />
          <div className="h-12 w-full animate-pulse rounded-xl bg-surface-muted/60" />
          <div className="h-12 w-full animate-pulse rounded-xl bg-surface-muted/50" />
        </div>
      </div>
    </motion.section>
  );
}
