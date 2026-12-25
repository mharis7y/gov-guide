"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  BookOpenText,
  GearSix,
  Moon,
  SidebarSimple,
  ShieldCheck,
  SignIn,
  Sun,
} from "@phosphor-icons/react";
import { getApiMode } from "@/lib/api";
import { cn } from "@/lib/utils";

interface HeaderProps {
  activeSourceCount: number;
  onOpenSources: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  isLoggedIn: boolean;
  onOpenAuth: () => void;
  isAdmin: boolean;
  onResetHome: () => void;
}

const themeListeners = new Set<() => void>();

function subscribeTheme(callback: () => void) {
  themeListeners.add(callback);
  return () => {
    themeListeners.delete(callback);
  };
}

function getThemeSnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function getServerThemeSnapshot(): boolean {
  return false;
}

export function Header({
  activeSourceCount,
  onOpenSources,
  sidebarOpen,
  onToggleSidebar,
  isLoggedIn,
  onOpenAuth,
  isAdmin,
  onResetHome,
}: HeaderProps) {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const apiMode = getApiMode();

  const toggleTheme = () => {
    const nextDark = !isDark;
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("govguide-theme", nextDark ? "dark" : "light");
    } catch {
      // Ignore storage failures
    }
    themeListeners.forEach((listener) => listener());
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
        <div className={cn(isLoggedIn && sidebarOpen && "lg:hidden")}>
          <div className="flex items-center gap-1.5">
            {isLoggedIn && (
              <button
                type="button"
                onClick={onToggleSidebar}
                aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
                aria-pressed={sidebarOpen}
                title={sidebarOpen ? "Hide taskbar" : "Show taskbar"}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted"
              >
                <SidebarSimple size={19} weight="bold" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onResetHome}
              className="group flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-1.5 text-left transition-colors hover:bg-surface-muted/70"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground shadow-sm transition-transform duration-150 group-active:scale-95">
                <ShieldCheck size={20} weight="fill" aria-hidden="true" />
              </span>
              <span className="flex flex-col">
                <span className="font-display text-base font-extrabold tracking-tight text-foreground sm:text-lg">
                  GovGuide
                </span>
                <span className="hidden text-xs font-medium text-muted-foreground sm:block">
                  Source-Verified Citizen Assistant
                </span>
              </span>
            </button>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-1 font-mono text-xs font-medium text-muted-foreground md:inline-flex"
            title={
              apiMode === "mock"
                ? "Running in standalone mock mode until FastAPI is connected"
                : "Connected to live FastAPI backend"
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiMode === "live" ? "bg-accent" : "bg-amber-500"
              }`}
              aria-hidden="true"
            />
            {apiMode === "live" ? "Live API" : "Preview Mode"}
          </span>

          <button
            type="button"
            onClick={onOpenSources}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted sm:px-3.5 sm:text-sm"
          >
            <BookOpenText size={17} weight="duotone" aria-hidden="true" />
            <span className="hidden sm:inline">Official Sources</span>
            <span className="rounded-md bg-accent-soft px-1.5 py-0.5 font-mono text-xs font-semibold text-accent">
              {activeSourceCount}
            </span>
          </button>

          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft px-3 py-2 text-xs font-bold text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <GearSix size={16} weight="bold" aria-hidden="true" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}

          {!isLoggedIn && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-bold text-accent-foreground transition-colors hover:bg-accent-hover sm:px-3.5 sm:text-sm"
            >
              <SignIn size={16} weight="bold" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            aria-pressed={isDark}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted"
          >
            {isDark ? (
              <Sun size={19} weight="bold" aria-hidden="true" />
            ) : (
              <Moon size={19} weight="bold" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
