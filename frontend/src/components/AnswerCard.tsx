"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowSquareOut,
  CalendarCheck,
  Check,
  ClipboardText,
  Copy,
  Flag,
  Lightning,
  ListChecks,
  MapPin,
  Printer,
  ShieldCheck,
} from "@phosphor-icons/react";
import { SERVICE_MAP } from "@/lib/constants";
import type { AskResponse } from "@/lib/types";
import { cn, extractDomain, formatVerifiedDate } from "@/lib/utils";

interface AnswerCardProps {
  response: AskResponse;
  queryText: string;
  onOpenReport: () => void;
}

export function AnswerCard({
  response,
  queryText,
  onOpenReport,
}: AnswerCardProps) {
  // Mounted with key={queryRunId} in parent so checklist resets cleanly between queries (Day 6 QA)
  const [checkedDocs, setCheckedDocs] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);

  const toggleDoc = (idx: number) => {
    setCheckedDocs((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const totalDocs = response.required_documents.length;
  const completedDocs = Object.values(checkedDocs).filter(Boolean).length;
  const progressPct = totalDocs > 0 ? Math.round((completedDocs / totalDocs) * 100) : 0;

  const serviceName = response.service_category
    ? SERVICE_MAP[response.service_category].name
    : "Government Service";

  const handleCopyChecklist = async () => {
    const text = [
      `GovGuide Verified Procedure — ${serviceName} (${response.jurisdiction})`,
      `Question: ${queryText}`,
      `Last Verified: ${response.last_verified}`,
      "",
      `Summary: ${response.summary}`,
      "",
      "Steps:",
      ...response.steps.map((s, i) => `${i + 1}. ${s}`),
      "",
      "Required Documents Checklist:",
      ...response.required_documents.map(
        (d, i) => `[${checkedDocs[i] ? "x" : " "}] ${d}`
      ),
      "",
      "Official Sources:",
      ...response.citations.map((c) => `- ${c.title}: ${c.url}`),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <motion.article
      aria-label={`Verified guide for ${serviceName}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm print:overflow-visible print:rounded-none print:border-0 print:shadow-none"
    >
      {/* Print-Only GovGuide RAG Official Letterhead */}
      <div className="hidden border-b-2 border-slate-900 pb-4 mb-4 print:block">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <ShieldCheck size={20} weight="fill" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                GovGuide RAG
              </p>
              <p className="text-xs font-medium text-slate-600">
                Source-Verified Citizen Government Services Assistant
              </p>
            </div>
          </div>
          <div className="text-right font-mono text-[11px] text-slate-700">
            <p>
              <strong>Service:</strong> {serviceName}
            </p>
            <p>
              <strong>Jurisdiction:</strong> {response.jurisdiction}
            </p>
            <p>
              <strong>Last Verified:</strong> {formatVerifiedDate(response.last_verified)}
            </p>
          </div>
        </div>
        {queryText && (
          <div className="mt-3 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900">
            <strong className="font-mono uppercase text-slate-600">Citizen Query: </strong>
            <span className="font-semibold">{queryText}</span>
          </div>
        )}
      </div>

      {/* Top Trust & Verification Bar */}
      <div className="no-print flex flex-col gap-3 border-b border-border bg-surface-muted/55 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
            <ShieldCheck size={14} weight="fill" aria-hidden="true" />
            <span>{serviceName}</span>
          </span>

          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-foreground">
            <MapPin size={13} weight="bold" className="text-accent" aria-hidden="true" />
            <span>{response.jurisdiction}</span>
          </span>

          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-xs font-medium text-foreground">
            <CalendarCheck size={13} weight="bold" className="text-accent" aria-hidden="true" />
            <span>Verified: {formatVerifiedDate(response.last_verified)}</span>
          </span>

          {response.cached && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-warning">
              <Lightning size={12} weight="fill" aria-hidden="true" />
              <span>Instant Cache</span>
            </span>
          )}

          {response.provider_used && response.provider_used !== "none" && (
            <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground">
              AI: {response.provider_used}
            </span>
          )}
        </div>

        {/* Utility Actions (Copy / Print) */}
        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyChecklist}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted"
          >
            {copied ? (
              <>
                <Check size={15} weight="bold" className="text-accent" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy size={15} weight="bold" aria-hidden="true" />
                <span>Copy Guide</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted"
          >
            <Printer size={15} weight="bold" aria-hidden="true" />
            <span className="hidden sm:inline">Print</span>
          </button>
        </div>
      </div>

      {/* Plain-Language Summary & Eligibility Callout */}
      <div className="space-y-3 border-b border-border px-4 py-5 sm:px-6">
        {response.eligibility && (
          <div className="rounded-xl border border-border bg-surface-muted/60 px-4 py-2.5 text-xs leading-relaxed text-foreground sm:text-sm">
            <span className="font-mono text-[11px] font-bold tracking-wider text-accent uppercase">
              Eligibility:{" "}
            </span>
            <span>{response.eligibility}</span>
          </div>
        )}
        <div>
          <p className="mb-1.5 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Official Procedure Summary
          </p>
          <div className="rounded-xl border-l-4 border-accent bg-accent-soft/55 px-4 py-3.5 text-[15px] leading-relaxed font-medium text-foreground sm:text-base">
            {response.summary}
          </div>
        </div>
      </div>

      {/* Main Content Grid: Steps + Interactive Document Checklist */}
      <div className="grid grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Step-by-Step Procedure Cards */}
        <section aria-labelledby="steps-heading" className="space-y-3.5 lg:col-span-7">
          <div className="flex items-center gap-2">
            <ClipboardText size={19} weight="duotone" className="text-accent" aria-hidden="true" />
            <h2
              id="steps-heading"
              className="font-display text-base font-bold text-foreground"
            >
              Step-by-Step Procedure
            </h2>
            <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
              {response.steps.length} steps
            </span>
          </div>

          <ol className="space-y-3">
            {response.steps.map((step, idx) => (
              <motion.li
                key={idx}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 340,
                  damping: 28,
                  delay: idx * 0.05,
                }}
                className="flex items-start gap-3.5 rounded-xl border border-border bg-background/55 p-3.5 sm:p-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent font-mono text-xs font-bold text-accent-foreground">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <p className="pt-0.5 text-sm leading-relaxed text-foreground sm:text-[15px]">
                  {step}
                </p>
              </motion.li>
            ))}
          </ol>
        </section>

        {/* Interactive Checkable Required Documents Checklist */}
        <section aria-labelledby="docs-heading" className="space-y-3.5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecks size={19} weight="duotone" className="text-accent" aria-hidden="true" />
              <h2
                id="docs-heading"
                className="font-display text-base font-bold text-foreground"
              >
                Required Documents
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-accent">
              {completedDocs}/{totalDocs} ready
            </span>
          </div>

          {/* Live readiness progress bar */}
          <div className="space-y-1">
            <div
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Required documents readiness"
              className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
            >
              <motion.div
                className="h-full rounded-full bg-accent"
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ type: "spring", stiffness: 280, damping: 28 }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Tap items below to check off documents before visiting the office.
            </p>
          </div>

          {/* Conditional Document Priority Chains (Priority 1 vs OR Fallback) */}
          {response.conditional_docs && response.conditional_docs.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                Conditional Document Priorities
              </p>
              <div className="space-y-2">
                {response.conditional_docs.map((cond, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-surface-muted/45 p-3 text-xs"
                  >
                    <p className="font-bold text-foreground">{cond.slot}</p>
                    <p className="mt-1 text-foreground">
                      <span className="font-mono text-[10px] font-bold text-accent uppercase">
                        Priority 1:{" "}
                      </span>
                      {cond.priority_1}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      <span className="font-mono text-[10px] font-bold text-warning uppercase">
                        OR Fallback:{" "}
                      </span>
                      {cond.fallback}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <ul className="space-y-2">
            {response.required_documents.map((docItem, idx) => {
              const isChecked = Boolean(checkedDocs[idx]);
              return (
                <li key={idx}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    onClick={() => toggleDoc(idx)}
                    className={cn(
                      "flex min-h-12 w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                      isChecked
                        ? "border-accent/45 bg-accent-soft/55"
                        : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/40"
                    )}
                  >
                    {/* Animated 21st.dev SVG stroke-draw checkmark */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                        isChecked
                          ? "border-accent bg-accent text-accent-foreground"
                          : "border-border-strong bg-surface"
                      )}
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="h-3.5 w-3.5"
                      >
                        <motion.path
                          d="M3.5 8.5L6.5 11.5L12.5 4.5"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={false}
                          animate={{
                            pathLength: isChecked ? 1 : 0,
                            opacity: isChecked ? 1 : 0,
                          }}
                          transition={{ duration: 0.2 }}
                        />
                      </svg>
                    </span>

                    <span
                      className={cn(
                        "text-sm leading-snug transition-colors",
                        isChecked
                          ? "text-muted-foreground line-through"
                          : "font-medium text-foreground"
                      )}
                    >
                      {docItem}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* Fees, Online Process & Related FAQs */}
      {(response.fees_note ||
        (response.online_process && response.online_process.length > 0) ||
        (response.related_faqs && response.related_faqs.length > 0)) && (
        <div className="space-y-4 border-t border-border px-4 py-5 sm:px-6">
          {response.fees_note && (
            <div className="rounded-xl border border-border bg-surface-muted/40 px-4 py-3 text-xs sm:text-sm">
              <span className="font-mono text-[11px] font-bold tracking-wider text-accent uppercase">
                Fees &amp; Processing Time:{" "}
              </span>
              <span className="text-foreground">{response.fees_note}</span>
            </div>
          )}

          {response.online_process && response.online_process.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="font-display text-xs font-bold tracking-wider text-muted-foreground uppercase">
                Online / Mobile App Process
              </h3>
              <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-foreground sm:text-sm">
                {response.online_process.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {response.related_faqs && response.related_faqs.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-display text-xs font-bold tracking-wider text-muted-foreground uppercase">
                Related FAQs
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {response.related_faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-background/60 p-3 text-xs"
                  >
                    <p className="font-bold text-foreground">{faq.question}</p>
                    <p className="mt-1 leading-relaxed text-muted-foreground">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clickable Official Portal Citations + One-Click Outdated Info Report */}
      <div className="border-t border-border bg-surface-muted/40 px-4 py-4 sm:px-6 print:bg-white print:px-0">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <h3 className="font-display text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Verified Official Portal Citations ({response.citations.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {response.citations.map((citation) => (
                <a
                  key={citation.url}
                  href={citation.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:bg-accent-soft/45 sm:text-sm"
                >
                  <span className="flex flex-col">
                    <span>{citation.title}</span>
                    <span className="font-mono text-[11px] font-normal text-accent">
                      {extractDomain(citation.url)}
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

          <button
            type="button"
            onClick={onOpenReport}
            className="no-print inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-bold text-foreground transition-colors hover:border-danger/60 hover:bg-danger-soft hover:text-danger sm:text-sm"
          >
            <Flag size={16} weight="duotone" aria-hidden="true" />
            <span>Report Outdated Info</span>
          </button>
        </div>
      </div>

      {/* Print-Only Footer Disclaimer */}
      <div className="mt-4 hidden border-t border-slate-300 pt-3 text-[11px] text-slate-600 print:flex print:items-center print:justify-between">
        <span>Generated by GovGuide RAG — Always confirm final fee slabs on the linked official portal.</span>
        <span className="font-mono">Verified: {formatVerifiedDate(response.last_verified)}</span>
      </div>
    </motion.article>
  );
}
