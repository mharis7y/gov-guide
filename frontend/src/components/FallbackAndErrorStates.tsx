"use client";

import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowClockwise,
  ArrowSquareOut,
  ClockCountdown,
  Info,
  WarningCircle,
} from "@phosphor-icons/react";
import { DEFAULT_SAMPLE_PROMPTS } from "@/lib/constants";
import type { AskResponse, ServiceCategory } from "@/lib/types";
import { extractDomain } from "@/lib/utils";

interface SafeFallbackCardProps {
  response: AskResponse;
  onTrySuggested: (prompt: string, cat: ServiceCategory) => void;
}

export function SafeFallbackCard({
  response,
  onTrySuggested,
}: SafeFallbackCardProps) {
  return (
    <motion.section
      role="region"
      aria-label="Official guide not found fallback"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="rounded-2xl border border-warning/40 bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
          <Info size={22} weight="fill" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h2 className="font-display text-base font-bold text-foreground sm:text-lg">
            Not Found in Verified Official Guides
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {response.summary}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-2.5">
        <h3 className="font-display text-xs font-bold tracking-wider text-muted-foreground uppercase">
          Visit Official Government Portals Directly
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {response.citations.map((portal) => (
            <a
              key={portal.url}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:bg-accent-soft/40"
            >
              <span className="flex flex-col">
                <span>{portal.title}</span>
                <span className="font-mono text-[11px] font-normal text-accent">
                  {extractDomain(portal.url)}
                </span>
              </span>
              <ArrowSquareOut
                size={16}
                weight="bold"
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <p className="mb-2 text-xs font-semibold text-muted-foreground">
          Or try one of our 4 verified MVP citizen services:
        </p>
        <div className="flex flex-wrap gap-2">
          {DEFAULT_SAMPLE_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onTrySuggested(item.label, item.category)}
              className="min-h-10 cursor-pointer rounded-full border border-border bg-surface-muted px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:bg-accent-soft"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </motion.section>
  );
}

interface ApiErrorAlertProps {
  status: number;
  message: string;
  retryAfterSeconds?: number;
  onRetry: () => void;
}

export function ApiErrorAlert({
  status,
  message,
  retryAfterSeconds,
  onRetry,
}: ApiErrorAlertProps) {
  const [countdown, setCountdown] = useState(retryAfterSeconds ?? 0);

  useEffect(() => {
    if (countdown <= 0) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdown]);

  const isRateLimit = status === 429;

  return (
    <motion.div
      role="alert"
      aria-live="assertive"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border p-5 shadow-sm ${
        isRateLimit
          ? "border-warning/50 bg-warning-soft/75"
          : "border-danger/45 bg-danger-soft/75"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isRateLimit
                ? "bg-warning/20 text-warning"
                : "bg-danger/20 text-danger"
            }`}
          >
            {isRateLimit ? (
              <ClockCountdown size={22} weight="fill" aria-hidden="true" />
            ) : (
              <WarningCircle size={22} weight="fill" aria-hidden="true" />
            )}
          </span>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold text-foreground sm:text-base">
              {isRateLimit
                ? "Too Many Requests — Brief Cooldown"
                : "Verification Service Temporarily Unavailable"}
            </h2>
            <p className="text-xs leading-relaxed text-foreground/90 sm:text-sm">
              {message}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={countdown > 0}
          onClick={onRetry}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-bold text-foreground transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ArrowClockwise size={15} weight="bold" aria-hidden="true" />
          <span>{countdown > 0 ? `Retry in ${countdown}s` : "Try Again"}</span>
        </button>
      </div>
    </motion.div>
  );
}
