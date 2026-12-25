"use client";

import React from "react";
import { motion } from "motion/react";
import {
  ArrowSquareOut,
  Car,
  Certificate,
  CheckCircle,
  GlobeHemisphereEast,
  IdentificationCard,
} from "@phosphor-icons/react";
import { SERVICE_LIST } from "@/lib/constants";
import type { ServiceCategory } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Spotlight } from "./ui/spotlight";

interface ServiceCardsGridProps {
  selectedService: ServiceCategory | null;
  onSelectService: (category: ServiceCategory | null) => void;
  showcaseOnly?: boolean;
}

const SERVICE_ICONS: Record<
  ServiceCategory,
  React.ComponentType<{ size?: number; weight?: "duotone" | "bold" | "fill"; className?: string; "aria-hidden"?: boolean }>
> = {
  cnic: IdentificationCard,
  passport: GlobeHemisphereEast,
  vehicle: Car,
  domicile: Certificate,
};

export function ServiceCardsGrid({
  selectedService,
  onSelectService,
  showcaseOnly = false,
}: ServiceCardsGridProps) {
  return (
    <section aria-labelledby="services-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="services-heading"
          className="font-display text-xs font-bold tracking-wider text-muted-foreground uppercase"
        >
          {showcaseOnly
            ? "Supported Pakistani Government Services"
            : "Choose a Verified Citizen Service (Optional Filter)"}
        </h2>
        {!showcaseOnly && selectedService && (
          <button
            type="button"
            onClick={() => onSelectService(null)}
            className="min-h-8 cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold text-accent transition-colors hover:bg-accent-soft"
          >
            Show all 4 services
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SERVICE_LIST.map((service, index) => {
          const Icon = SERVICE_ICONS[service.id];
          const isSelected = selectedService === service.id;

          return (
            <motion.div
              key={service.id}
              role={showcaseOnly ? undefined : "button"}
              tabIndex={showcaseOnly ? undefined : 0}
              onClick={() => {
                if (!showcaseOnly) {
                  onSelectService(isSelected ? null : service.id);
                }
              }}
              onKeyDown={(e) => {
                if (!showcaseOnly && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onSelectService(isSelected ? null : service.id);
                }
              }}
              aria-pressed={showcaseOnly ? undefined : isSelected}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                type: "spring",
                stiffness: 360,
                damping: 28,
                delay: index * 0.05,
              }}
              className={cn(
                "group relative flex min-h-[168px] w-full flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200",
                !showcaseOnly && "cursor-pointer",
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
                    "flex h-10 w-10 items-center justify-center rounded-xl border transition-colors",
                    isSelected
                      ? "border-accent/30 bg-accent text-accent-foreground"
                      : "border-border bg-surface-muted text-foreground group-hover:border-accent/40 group-hover:text-accent"
                  )}
                >
                  <Icon size={22} weight="duotone" aria-hidden={true} />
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
                {showcaseOnly && (
                  <a
                    href={service.officialPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-accent hover:underline"
                  >
                    <span>Portal</span>
                    <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
                  </a>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
