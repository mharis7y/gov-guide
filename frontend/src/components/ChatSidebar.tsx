"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChatCircleText,
  GearSix,
  LockSimple,
  MagnifyingGlass,
  Plus,
  ShieldCheck,
  SidebarSimple,
  SignIn,
  SignOut,
  UserCircle,
  X,
} from "@phosphor-icons/react";
import type { ChatThread } from "@/lib/types";
import { cn, formatVerifiedDate } from "@/lib/utils";

interface ChatSidebarProps {
  openDesktop: boolean;
  openMobile: boolean;
  onCloseMobile: () => void;
  onToggleDesktop: () => void;
  threads: ChatThread[];
  historyLoading: boolean;
  activeChatId: string | null;
  onNewChat: () => void;
  onSelectThread: (thread: ChatThread) => void;
  userEmail: string | null;
  isAdmin: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function ChatSidebar({
  openDesktop,
  openMobile,
  onCloseMobile,
  onToggleDesktop,
  threads,
  historyLoading,
  activeChatId,
  onNewChat,
  onSelectThread,
  userEmail,
  isAdmin,
  onOpenAuth,
  onSignOut,
}: ChatSidebarProps) {
  const [filterText, setFilterText] = useState("");

  const filteredItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.department_slug || "").toLowerCase().includes(q) ||
        t.turns.some((turn) => turn.query.toLowerCase().includes(q))
    );
  }, [threads, filterText]);

  const sidebarContent = (
    <div className="flex h-full w-72 flex-col border-r border-border bg-surface">
      {/* Top Brand + New Chat */}
      <div className="space-y-3 border-b border-border p-3.5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="flex items-center gap-2 font-display text-base font-extrabold text-foreground"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <ShieldCheck size={18} weight="fill" aria-hidden="true" />
            </span>
            <span>GovGuide</span>
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground lg:hidden"
          >
            <X size={17} weight="bold" />
          </button>
          <button
            type="button"
            onClick={onToggleDesktop}
            aria-label="Collapse taskbar"
            title="Collapse taskbar"
            className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground lg:inline-flex"
          >
            <SidebarSimple size={17} weight="duotone" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-3 text-xs font-bold text-accent-foreground shadow-xs transition-colors hover:bg-accent-hover"
        >
          <Plus size={16} weight="bold" aria-hidden="true" />
          <span>New Procedure Query</span>
        </button>

        {/* Search History Input */}
        <div className="relative">
          <MagnifyingGlass
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Search saved history..."
            aria-label="Filter search history"
            className="min-h-9 w-full rounded-xl border border-border bg-background pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {/* Scrollable History List (Only visible when signed in) */}
      <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
        {!userEmail ? (
          <div className="mt-2 rounded-2xl border border-dashed border-border bg-background/60 p-4 text-center">
            <LockSimple
              size={24}
              weight="duotone"
              className="mx-auto mb-2 text-accent"
              aria-hidden="true"
            />
            <p className="text-xs font-bold text-foreground">
              History Locked in Guest Mode
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              You can ask any government procedure question freely. Sign in to save and search your history.
            </p>
            <button
              type="button"
              onClick={() => {
                onOpenAuth();
                onCloseMobile();
              }}
              className="mt-3 min-h-9 w-full cursor-pointer rounded-xl bg-accent px-3 text-xs font-bold text-accent-foreground hover:bg-accent-hover"
            >
              Sign In to Unlock
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-1.5 pb-1">
              <span className="font-mono text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                Saved History
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {filteredItems.length}
              </span>
            </div>

            {historyLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-14 animate-pulse rounded-xl bg-surface-muted/70"
                  />
                ))}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-4 text-center">
                <ChatCircleText
                  size={24}
                  className="mx-auto mb-1.5 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="text-xs font-semibold text-foreground">
                  {filterText ? "No matching queries" : "No history yet"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Your verified answers will appear here.
                </p>
              </div>
            ) : (
              filteredItems.map((thread) => {
                const isActive = activeChatId === thread.id;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => {
                      onSelectThread(thread);
                      onCloseMobile();
                    }}
                    className={cn(
                      "group w-full cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-colors",
                      isActive
                        ? "border-accent/50 bg-accent-soft/65 text-foreground"
                        : "border-transparent bg-transparent hover:border-border hover:bg-surface-muted/60"
                    )}
                  >
                    <p className="line-clamp-2 text-xs leading-snug font-semibold text-foreground group-hover:text-accent">
                      {thread.title}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-surface-muted px-1.5 py-0.5 font-bold text-accent uppercase">
                          {thread.department_slug || "general"}
                        </span>
                        {thread.turns.length > 1 && (
                          <span>{thread.turns.length} msgs</span>
                        )}
                      </div>
                      <span>{formatVerifiedDate(thread.updated_at.slice(0, 10))}</span>
                    </div>
                  </button>
                );
              })
            )}
          </>
        )}
      </div>

      {/* Bottom Account & Admin Footer */}
      <div className="space-y-2 border-t border-border bg-surface-muted/35 p-3">
        {isAdmin && (
          <Link
            href="/admin"
            className="flex min-h-9 w-full items-center justify-between rounded-xl border border-accent/35 bg-accent-soft px-3 text-xs font-bold text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <span className="flex items-center gap-2">
              <GearSix size={15} weight="bold" aria-hidden="true" />
              <span>Admin Console</span>
            </span>
            <span className="font-mono text-[10px] uppercase">RBAC</span>
          </Link>
        )}

        {userEmail ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <UserCircle
                size={22}
                weight="duotone"
                className="shrink-0 text-accent"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {userEmail}
                </p>
                <p className="font-mono text-[10px] text-muted-foreground uppercase">
                  {isAdmin ? "Admin" : "Citizen"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-danger-soft hover:text-danger"
            >
              <SignOut size={16} weight="bold" />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-3 text-xs font-bold text-foreground transition-colors hover:bg-surface-muted"
            >
              <SignIn size={15} weight="bold" aria-hidden="true" />
              <span>Sign In / Google</span>
            </button>
            <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
              <span>Guest mode active</span>
              <Link href="/login" className="font-semibold text-accent hover:underline">
                Full Login
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Smooth Collapsible Sidebar */}
      <aside
        aria-hidden={!openDesktop}
        className={cn(
          "no-print hidden shrink-0 overflow-hidden transition-all duration-200 ease-out lg:block",
          openDesktop ? "w-72 opacity-100" : "w-0 opacity-0"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {openMobile && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
