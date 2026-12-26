import React from "react";
import { LockSimple } from "@phosphor-icons/react";

export function PiiSafetyBanner() {
  return (
    <div
      role="note"
      aria-label="Privacy and personal data safety notice"
      className="no-print border-b border-border bg-accent-soft/75 dark:bg-accent-soft"
    >
      <div className="mx-auto flex max-w-5xl items-center justify-center gap-2 px-3 py-2 text-center text-xs font-medium text-foreground sm:px-6 sm:text-[13px]">
        <LockSimple
          size={15}
          weight="bold"
          className="shrink-0 text-accent"
          aria-hidden="true"
        />
        <span>
          <strong className="font-bold">Privacy First:</strong> Never enter your{" "}
          <span className="font-semibold underline decoration-accent/50 underline-offset-2">
            CNIC number, Passport number, or OTP
          </span>
          . Free to use, no login needed — verified official guidance only.
        </span>
      </div>
    </div>
  );
}
