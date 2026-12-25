"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowSquareOut,
  Car,
  Certificate,
  CheckCircle,
  GlobeHemisphereEast,
  IdentificationCard,
  ListChecks,
} from "@phosphor-icons/react";
import { SERVICE_LIST, SERVICE_MAP } from "@/lib/constants";
import type { ServiceCategory } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Spotlight } from "./ui/spotlight";

interface ServiceCardsGridProps {
  selectedService: ServiceCategory | null;
  onSelectService: (category: ServiceCategory | null) => void;
  isLoggedIn?: boolean;
  onSelectSubService?: (query: string, category: ServiceCategory) => void;
  onOpenAuth?: () => void;
}

const SERVICE_ICONS: Record<
  ServiceCategory,
  React.ComponentType<{
    size?: number;
    weight?: "duotone" | "bold" | "fill";
    className?: string;
    "aria-hidden"?: boolean;
  }>
> = {
  cnic: IdentificationCard,
  passport: GlobeHemisphereEast,
  vehicle: Car,
  domicile: Certificate,
};

export function ServiceCardsGrid({
  selectedService,
  onSelectService,
  isLoggedIn = false,
  onSelectSubService,
  onOpenAuth,
}: ServiceCardsGridProps) {
  const activeMeta = selectedService ? SERVICE_MAP[selectedService] : null;

  return (
    <section aria-labelledby="services-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="services-heading"
          className="font-display text-xs font-bold tracking-wider text-muted-foreground uppercase"
        >
          Select a Government Department to View Services
        </h2>
        {selectedService && (
          <button
            type="button"
            onClick={() => onSelectService(null)}
            className="min-h-8 cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold text-accent transition-colors hover:bg-accent-soft"
          >
            Collapse selection
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SERVICE_LIST.map((service, index) => {
          const Icon = SERVICE_ICONS[service.id];
          const isSelected = selectedService === service.id;

          return (
            <motion.button
              key={service.id}
              type="button"
              onClick={() => onSelectService(isSelected ? null : service.id)}
              aria-pressed={isSelected}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                type: "spring",
                stiffness: 360,
                damping: 28,
                delay: index * 0.05,
              }}
              whileTap={{ scale: 0.985 }}
              className={cn(
                "group relative flex min-h-[164px] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200",
                isSelected
                  ? "border-accent bg-accent-soft/45 shadow-sm dark:bg-accent-soft/80"
                  : "border-border bg-surface hover:border-border-strong hover:shadow-md"
              )}
            >
              <Spotlight size={170} />

              {isSelected && (
                <motion.span
                  layoutId="selected-service-border"
                  aria-hidden="true"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-accent ring-inset"
                />
              )}

              <div className="relative z-10 flex items-start justify-between gap-2">
                <span
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-xl border transition-colors",
                    isSelected
                      ? "border-accent/30 bg-accent text-accent-foreground"
                      : "border-border bg-surface-muted text-foreground group-hover:border-accent/40 group-hover:text-accent"
                  )}
                >
                  <Icon size={24} weight="duotone" aria-hidden={true} />
                </span>

                {isSelected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">
                    <CheckCircle size={13} weight="fill" aria-hidden="true" />
                    Selected
                  </span>
                ) : (
                  <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                    {service.authority}
                  </span>
                )}
              </div>

              <div className="relative z-10 mt-3 space-y-1">
                <h3 className="font-display text-sm font-bold text-foreground sm:text-[15px]">
                  {service.name}
                </h3>
                <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {service.description}
                </p>
              </div>

              <div className="relative z-10 mt-3 flex items-center justify-between gap-2 pt-1">
                <span className="inline-flex items-center rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-foreground/85 dark:bg-background/60">
                  {service.jurisdictionBadge}
                </span>
                <span className="font-mono text-[10px] font-bold text-accent">
                  {service.subServices.length} services
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Expanded Department Sub-Services Drawer */}
      <AnimatePresence mode="wait">
        {activeMeta && (
          <motion.div
            key={activeMeta.id}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border border-accent/35 bg-surface p-5 shadow-sm"
          >
            <div className="flex flex-col gap-3 border-b border-border pb-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <ListChecks size={20} weight="duotone" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-sm font-extrabold text-foreground sm:text-base">
                    {activeMeta.authority} — Available Procedures
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Jurisdiction: <strong className="text-foreground">{activeMeta.jurisdiction}</strong>
                  </p>
                </div>
              </div>

              <a
                href={activeMeta.officialPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-accent transition-colors hover:border-accent hover:bg-accent-soft/40"
              >
                <span>Visit Official Portal</span>
                <ArrowSquareOut size={14} weight="bold" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {activeMeta.subServices.map((sub) => (
                <button
                  key={sub.title}
                  type="button"
                  onClick={() => {
                    if (isLoggedIn && onSelectSubService) {
                      onSelectSubService(sub.sampleQuery, activeMeta.id);
                    } else if (onOpenAuth) {
                      onOpenAuth();
                    }
                  }}
                  className="group flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-background/70 p-3.5 text-left transition-all hover:border-accent/60 hover:bg-accent-soft/25"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground group-hover:text-accent sm:text-sm">
                        {sub.title}
                      </span>
                      <ArrowRight
                        size={14}
                        weight="bold"
                        className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {sub.summary}
                    </p>
                  </div>
                  <span className="mt-2.5 font-mono text-[10px] font-semibold text-accent">
                    {isLoggedIn ? "Ask AI for checklist →" : "Sign in to get AI checklist →"}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
