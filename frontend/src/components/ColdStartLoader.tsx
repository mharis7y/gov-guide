"use client";

import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { CloudArrowUp, MagnifyingGlass } from "@phosphor-icons/react";

export function ColdStartLoader() {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - start) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  const isColdStart = elapsedSeconds >= 3;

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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            {isColdStart ? (
              <CloudArrowUp size={22} weight="duotone" aria-hidden="true" />
            ) : (
              <MagnifyingGlass size={20} weight="bold" aria-hidden="true" />
            )}
          </span>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold text-foreground sm:text-base">
              {isColdStart
                ? "Waking up verification server..."
                : "Searching verified official guides..."}
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
              {isColdStart
                ? "GovGuide runs on zero-cost free-tier hosting (Render sleeps after 15 min idle). First wake-up takes ~25–40 seconds; repeat queries load in under 500ms."
                : "Checking active official portals, required document checklists, and source verification dates."}
            </p>
          </div>
        </div>

        <span className="self-start rounded-full border border-border bg-surface-muted px-3 py-1 font-mono text-xs font-semibold text-muted-foreground sm:self-center">
          {elapsedSeconds}s
        </span>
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
