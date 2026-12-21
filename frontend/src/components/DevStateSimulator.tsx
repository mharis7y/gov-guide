"use client";

import React, { useState } from "react";
import { SlidersHorizontal, X } from "@phosphor-icons/react";
import { getApiMode } from "@/lib/api";
import type { SimulatedApiScenario } from "@/lib/types";
import { cn } from "@/lib/utils";

interface DevStateSimulatorProps {
  scenario: SimulatedApiScenario;
  onChangeScenario: (next: SimulatedApiScenario) => void;
}

const SCENARIOS: { id: SimulatedApiScenario; label: string }[] = [
  { id: "auto", label: "Auto Match" },
  { id: "cached", label: "Cached (<500ms)" },
  { id: "cold_start", label: "Render Cold Start (5s)" },
  { id: "not_found", label: "Safe Fallback (No Match)" },
  { id: "rate_limit_429", label: "Rate Limit (429)" },
  { id: "server_error_503", label: "Server Busy (503)" },
];

export function DevStateSimulator({
  scenario,
  onChangeScenario,
}: DevStateSimulatorProps) {
  const [open, setOpen] = useState(false);

  if (getApiMode() !== "mock") return null;

  return (
    <div className="no-print fixed right-3 bottom-3 z-40 sm:right-5 sm:bottom-5">
      {open ? (
        <div className="w-72 rounded-2xl border border-border-strong bg-surface p-3.5 shadow-xl">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold tracking-wider text-foreground uppercase">
              Mock API State Preview
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Collapse mock state simulator"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            >
              <X size={15} weight="bold" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChangeScenario(item.id);
                  setOpen(false);
                }}
                className={cn(
                  "min-h-9 cursor-pointer rounded-lg px-3 py-1.5 text-left text-xs font-semibold transition-colors",
                  scenario === item.id
                    ? "bg-accent text-accent-foreground"
                    : "bg-surface-muted/70 text-foreground hover:bg-surface-muted"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] leading-snug text-muted-foreground">
            Only visible in Mock Mode. Set{" "}
            <code className="font-mono">NEXT_PUBLIC_API_MODE=live</code> to connect
            FastAPI.
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-surface/95 px-3.5 py-2 font-mono text-xs font-semibold text-foreground shadow-lg backdrop-blur-sm transition-colors hover:border-accent"
        >
          <SlidersHorizontal size={15} weight="bold" className="text-accent" aria-hidden="true" />
          <span>
            QA Sim: {SCENARIOS.find((s) => s.id === scenario)?.label}
          </span>
        </button>
      )}
    </div>
  );
}
