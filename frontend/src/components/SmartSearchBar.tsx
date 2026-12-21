"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Broom,
  MagnifyingGlass,
  ShieldWarning,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import {
  DEFAULT_SAMPLE_PROMPTS,
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  SEARCH_PLACEHOLDERS,
  SERVICE_MAP,
} from "@/lib/constants";
import { scanForPII, stripPIIFromQuery } from "@/lib/pii-guard";
import type { ServiceCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SmartSearchBarProps {
  query: string;
  onQueryChange: (val: string) => void;
  selectedService: ServiceCategory | null;
  onSelectService: (category: ServiceCategory | null) => void;
  onSubmit: (queryText: string, category?: ServiceCategory) => void;
  isLoading: boolean;
}

export function SmartSearchBar({
  query,
  onQueryChange,
  selectedService,
  onSelectService,
  onSubmit,
  isLoading,
}: SmartSearchBarProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const piiResult = scanForPII(query);

  // Cycle placeholder hints when idle (pauses on focus, input text, or reduced motion)
  useEffect(() => {
    if (isFocused || query.length > 0 || shouldReduceMotion) return;
    const id = window.setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % SEARCH_PLACEHOLDERS.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [isFocused, query.length, shouldReduceMotion]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();

    if (piiResult.blocked) {
      return;
    }

    if (cleaned.length < MIN_QUERY_LENGTH) {
      setValidationError("Please enter at least 3 characters describing your procedure question.");
      return;
    }

    if (cleaned.length > MAX_QUERY_LENGTH) {
      setValidationError(`Please keep your question under ${MAX_QUERY_LENGTH} characters.`);
      return;
    }

    setValidationError(null);
    onSubmit(cleaned, selectedService ?? undefined);
  };

  const handleStripPii = () => {
    const sanitized = stripPIIFromQuery(query);
    onQueryChange(sanitized);
    setValidationError(null);
  };

  const handleChipClick = (promptText: string, cat?: ServiceCategory) => {
    setValidationError(null);
    if (cat && !selectedService) {
      onSelectService(cat);
    }
    onQueryChange(promptText);
    onSubmit(promptText, cat ?? selectedService ?? undefined);
  };

  const activeChips = selectedService
    ? SERVICE_MAP[selectedService].samplePrompts.map((p) => ({
        label: p,
        category: selectedService,
      }))
    : DEFAULT_SAMPLE_PROMPTS;

  const describedByIds = [
    piiResult.blocked ? "pii-alert-msg" : null,
    validationError ? "query-validation-msg" : null,
    "query-char-hint",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-3.5">
      <form onSubmit={handleFormSubmit} noValidate>
        <div
          className={cn(
            "relative rounded-2xl border bg-surface p-2 shadow-sm transition-[color,background-color,border-color,box-shadow] duration-200 sm:p-2.5",
            piiResult.blocked
              ? "border-danger ring-2 ring-danger/25"
              : isFocused
                ? "border-accent shadow-md ring-2 ring-accent/20"
                : "border-border-strong/80 hover:border-border-strong"
          )}
        >
          {/* Active filter pill & char meter */}
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              {selectedService ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                  <span>Filter: {SERVICE_MAP[selectedService].shortTitle}</span>
                  <button
                    type="button"
                    onClick={() => onSelectService(null)}
                    aria-label={`Remove ${SERVICE_MAP[selectedService].name} filter`}
                    className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-accent/15"
                  >
                    <X size={12} weight="bold" aria-hidden="true" />
                  </button>
                </span>
              ) : (
                <span className="text-xs font-medium text-muted-foreground">
                  Searching across all 4 verified services
                </span>
              )}
            </div>

            <span
              id="query-char-hint"
              className={cn(
                "font-mono text-[11px]",
                query.length > MAX_QUERY_LENGTH
                  ? "font-bold text-danger"
                  : "text-muted-foreground"
              )}
            >
              {query.length}/{MAX_QUERY_LENGTH}
            </span>
          </div>

          {/* Input + Submit row (stacks nicely on 360px mobile) */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex min-h-12 flex-1 items-center">
              <MagnifyingGlass
                size={20}
                weight="bold"
                aria-hidden="true"
                className="pointer-events-none absolute left-3 text-muted-foreground"
              />

              <label htmlFor="govguide-query" className="sr-only">
                Ask a government procedure question
              </label>

              <input
                id="govguide-query"
                type="text"
                value={query}
                maxLength={MAX_QUERY_LENGTH + 20}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onChange={(e) => {
                  onQueryChange(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                aria-invalid={piiResult.blocked || Boolean(validationError)}
                aria-describedby={describedByIds}
                placeholder={shouldReduceMotion ? SEARCH_PLACEHOLDERS[0] : ""}
                autoComplete="off"
                className="min-h-12 w-full rounded-xl bg-transparent py-2.5 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-accent/40 sm:text-base"
              />

              {/* Animated 21st.dev vanish-style placeholder overlay */}
              {!query && !shouldReduceMotion && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-10 left-10 flex items-center overflow-hidden"
                >
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={selectedService ?? placeholderIdx}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22 }}
                      className="truncate text-[14px] text-muted-foreground sm:text-[15px]"
                    >
                      {selectedService
                        ? `Ask about ${SERVICE_MAP[selectedService].name}...`
                        : SEARCH_PLACEHOLDERS[placeholderIdx]}
                    </motion.span>
                  </AnimatePresence>
                </div>
              )}

              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onQueryChange("");
                    setValidationError(null);
                  }}
                  aria-label="Clear search query"
                  className="absolute right-1.5 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  <X size={16} weight="bold" aria-hidden="true" />
                </button>
              )}
            </div>

            <motion.button
              type="submit"
              disabled={isLoading || piiResult.blocked}
              whileTap={
                isLoading || piiResult.blocked ? undefined : { scale: 0.98 }
              }
              className={cn(
                "inline-flex min-h-12 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 font-display text-sm font-bold transition-colors sm:w-auto sm:min-w-[144px]",
                piiResult.blocked || isLoading
                  ? "cursor-not-allowed bg-surface-muted text-muted-foreground"
                  : "bg-accent text-accent-foreground shadow-sm hover:bg-accent-hover"
              )}
            >
              <span>{isLoading ? "Checking..." : "Get Guide"}</span>
              <ArrowRight size={17} weight="bold" aria-hidden="true" />
            </motion.button>
          </div>
        </div>

        {/* Real-Time Client PII Safety Guardrail (SRS FR-05 / AC-04) */}
        <AnimatePresence>
          {piiResult.blocked && (
            <motion.div
              id="pii-alert-msg"
              role="alert"
              aria-live="assertive"
              initial={{ opacity: 0, y: -6 }}
              animate={
                shouldReduceMotion
                  ? { opacity: 1, y: 0 }
                  : { opacity: 1, y: 0, x: [0, -5, 5, -3, 3, 0] }
              }
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28 }}
              className="mt-2.5 flex flex-col gap-3 rounded-xl border border-danger/40 bg-danger-soft p-3.5 text-sm text-foreground sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <ShieldWarning
                  size={22}
                  weight="fill"
                  className="mt-0.5 shrink-0 text-danger"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="font-display text-sm font-bold text-danger">
                    Personal Information Blocked (Never Sent)
                  </p>
                  <p className="text-xs leading-relaxed text-foreground/90 sm:text-[13px]">
                    {piiResult.reason}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleStripPii}
                className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-danger/40 bg-surface px-3.5 py-2 text-xs font-bold text-danger transition-colors hover:bg-danger hover:text-white"
              >
                <Broom size={16} weight="bold" aria-hidden="true" />
                <span>Remove personal numbers</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Inline length validation error */}
        {validationError && !piiResult.blocked && (
          <p
            id="query-validation-msg"
            role="alert"
            className="mt-2 px-1 text-xs font-semibold text-danger"
          >
            {validationError}
          </p>
        )}
      </form>

      {/* Contextual Sample Prompt Chips (English + Roman-Urdu) */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Sparkle size={14} weight="fill" className="text-accent" aria-hidden="true" />
          <span>
            {selectedService
              ? `Try a ${SERVICE_MAP[selectedService].shortTitle} question (English or Roman Urdu):`
              : "Popular citizen questions:"}
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={selectedService ?? "all"}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="flex flex-wrap gap-2"
          >
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={isLoading}
                onClick={() => handleChipClick(chip.label, chip.category)}
                className="min-h-10 cursor-pointer rounded-full border border-border bg-surface px-3.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:bg-accent-soft/60 hover:text-foreground disabled:opacity-50 sm:text-[13px]"
              >
                {chip.label}
              </button>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
