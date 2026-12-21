"use client";

import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle, Flag, ShieldWarning, X } from "@phosphor-icons/react";
import { submitOutdatedReport, ApiError } from "@/lib/api";
import { MAX_REPORT_NOTE_LENGTH, REPORT_ISSUE_OPTIONS } from "@/lib/constants";
import { scanForPII } from "@/lib/pii-guard";
import type { AskResponse, ReportIssueType } from "@/lib/types";
import { cn, extractDomain } from "@/lib/utils";

interface ReportOutdatedModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  response: AskResponse | null;
  queryText: string;
}

interface ReportFormBodyProps {
  response: AskResponse;
  queryText: string;
  onClose: () => void;
}

function ReportFormBody({ response, queryText, onClose }: ReportFormBodyProps) {
  const [issueType, setIssueType] = useState<ReportIssueType>("docs_changed");
  const [selectedUrl, setSelectedUrl] = useState(
    response.citations[0]?.url || ""
  );
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const notePii = scanForPII(note);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!response.service_category || notePii.blocked) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await submitOutdatedReport({
        service_category: response.service_category,
        query_text: queryText,
        reported_source_url: selectedUrl || response.citations[0]?.url || "",
        issue_type: issueType,
        user_note: note.trim() || undefined,
      });
      setReceiptId(res.report_id);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : "Could not submit your report right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (receiptId) {
    return (
      <div
        role="status"
        className="mt-5 space-y-4 rounded-xl border border-accent/35 bg-accent-soft/60 p-4 text-center"
      >
        <CheckCircle
          size={36}
          weight="fill"
          className="mx-auto text-accent"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h3 className="font-display text-base font-bold text-foreground">
            Thank You — Report Logged
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Our team will re-verify this official portal guide and update the
            checklist.
          </p>
          <p className="pt-1 font-mono text-xs text-accent">
            Reference ID: {receiptId}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
          What looks outdated?
        </legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {REPORT_ISSUE_OPTIONS.map((opt) => {
            const active = issueType === opt.value;
            return (
              <label
                key={opt.value}
                className={cn(
                  "flex min-h-12 cursor-pointer flex-col justify-center rounded-xl border p-3 transition-colors",
                  active
                    ? "border-accent bg-accent-soft/55"
                    : "border-border bg-surface hover:border-border-strong"
                )}
              >
                <input
                  type="radio"
                  name="issue_type"
                  value={opt.value}
                  checked={active}
                  onChange={() => setIssueType(opt.value)}
                  className="sr-only"
                />
                <span className="text-xs font-bold text-foreground sm:text-sm">
                  {opt.label}
                </span>
                <span className="mt-0.5 text-xs leading-snug text-muted-foreground">
                  {opt.hint}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {response.citations.length > 0 && (
        <div className="space-y-1.5">
          <label
            htmlFor="report-source-url"
            className="block text-xs font-bold tracking-wider text-muted-foreground uppercase"
          >
            Affected Official Source
          </label>
          <select
            id="report-source-url"
            value={selectedUrl}
            onChange={(e) => setSelectedUrl(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent"
          >
            {response.citations.map((c) => (
              <option key={c.url} value={c.url}>
                {c.title} ({extractDomain(c.url)})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="report-note"
            className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
          >
            Optional Note (No Personal IDs)
          </label>
          <span className="font-mono text-xs text-muted-foreground">
            {note.length}/{MAX_REPORT_NOTE_LENGTH}
          </span>
        </div>
        <textarea
          id="report-note"
          rows={3}
          maxLength={MAX_REPORT_NOTE_LENGTH}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={notePii.blocked}
          aria-describedby={notePii.blocked ? "report-note-pii" : undefined}
          placeholder="Example: Urgent passport fee was updated on the DGIP portal this month."
          className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent"
        />
        {notePii.blocked && (
          <p
            id="report-note-pii"
            role="alert"
            className="flex items-center gap-1.5 text-xs font-semibold text-danger"
          >
            <ShieldWarning size={15} weight="fill" aria-hidden="true" />
            <span>{notePii.reason}</span>
          </p>
        )}
      </div>

      {submitError && (
        <p role="alert" className="text-xs font-semibold text-danger">
          {submitError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Dialog.Close asChild>
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
          >
            Cancel
          </button>
        </Dialog.Close>
        <button
          type="submit"
          disabled={submitting || notePii.blocked}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-5 py-2 text-sm font-bold text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Submitting..." : "Submit Report"}
        </button>
      </div>
    </form>
  );
}

export function ReportOutdatedModal({
  open,
  onOpenChange,
  response,
  queryText,
}: ReportOutdatedModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-2xl sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger">
                <Flag size={20} weight="fill" aria-hidden="true" />
              </span>
              <div>
                <Dialog.Title className="font-display text-base font-bold text-foreground sm:text-lg">
                  Report Outdated Information
                </Dialog.Title>
                <Dialog.Description className="text-xs text-muted-foreground">
                  Help keep GovGuide accurate for every citizen. No login needed.
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close report dialog"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {open && response && (
            <ReportFormBody
              key={`${response.service_category}-${queryText}`}
              response={response}
              queryText={queryText}
              onClose={() => onOpenChange(false)}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
