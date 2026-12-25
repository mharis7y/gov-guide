"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig } from "motion/react";
import { CheckCircle, ShieldCheck } from "@phosphor-icons/react";
import {
  ApiError,
  askGovGuide,
  fetchOfficialSources,
  fetchSearchHistory,
} from "@/lib/api";
import { MOCK_OFFICIAL_SOURCES } from "@/lib/mock-data";
import { supabase } from "@/lib/supabase";
import type {
  AskResponse,
  OfficialSource,
  SearchHistoryItem,
  ServiceCategory,
  SimulatedApiScenario,
} from "@/lib/types";
import { AnswerCard } from "./AnswerCard";
import { AuthModal } from "./AuthModal";
import { ChatSidebar } from "./ChatSidebar";
import { ColdStartLoader } from "./ColdStartLoader";
import { DevStateSimulator } from "./DevStateSimulator";
import { ApiErrorAlert, SafeFallbackCard } from "./FallbackAndErrorStates";
import { Header } from "./Header";
import { OfficialSourcesDrawer } from "./OfficialSourcesDrawer";
import { PiiSafetyBanner } from "./PiiSafetyBanner";
import { ReportOutdatedModal } from "./ReportOutdatedModal";
import { SearchHistoryDrawer } from "./SearchHistoryDrawer";
import { ServiceCardsGrid } from "./ServiceCardsGrid";
import { SmartSearchBar } from "./SmartSearchBar";

interface ChatTurn {
  id: string;
  query: string;
  response: AskResponse;
}

export function CitizenAssistantShell() {
  const [selectedService, setSelectedService] = useState<ServiceCategory | null>(
    null
  );
  const [query, setQuery] = useState("");
  const [lastSubmittedQuery, setLastSubmittedQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [reportTarget, setReportTarget] = useState<{
    query: string;
    response: AskResponse;
  } | null>(null);
  const [queryRunId, setQueryRunId] = useState(0);
  const [apiError, setApiError] = useState<{
    status: number;
    message: string;
    retryAfterSeconds?: number;
  } | null>(null);

  const [sources, setSources] = useState<OfficialSource[]>(MOCK_OFFICIAL_SOURCES);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sidebarDesktopOpen, setSidebarDesktopOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [historyItems, setHistoryItems] = useState<SearchHistoryItem[]>([]);
  const [historyLoading] = useState(false);
  const [sessionId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      let sid = localStorage.getItem("govguide-session-id");
      if (!sid) {
        sid = `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem("govguide-session-id", sid);
      }
      return sid;
    } catch {
      return `anon_${Date.now().toString(36)}`;
    }
  });
  const [accessToken, setAccessToken] = useState<string | undefined>(undefined);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [scenario, setScenario] = useState<SimulatedApiScenario>("auto");

  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const sess = data.session;
      setAccessToken(sess?.access_token);
      setUserEmail(sess?.user?.email ?? null);
      const role = sess?.user?.app_metadata?.role || sess?.user?.user_metadata?.role;
      setIsAdmin(role === "admin");
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setAccessToken(sess?.access_token);
      setUserEmail(sess?.user?.email ?? null);
      const role = sess?.user?.app_metadata?.role || sess?.user?.user_metadata?.role;
      setIsAdmin(role === "admin");
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchOfficialSources()
      .then((res) => {
        if (active && res.sources.length > 0) {
          setSources(res.sources);
        }
      })
      .catch(() => {
        // Keep fallback sources list cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    fetchSearchHistory(undefined, accessToken)
      .then((res) => {
        if (active) setHistoryItems(res.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [accessToken]);

  const executeQuery = async (
    queryText: string,
    category?: ServiceCategory
  ) => {
    setIsLoading(true);
    setApiError(null);
    setLastSubmittedQuery(queryText);

    try {
      const res = await askGovGuide(
        {
          query: queryText,
          service_category: category,
          session_id: sessionId || undefined,
        },
        scenario,
        accessToken
      );
      setChatTurns((prev) => [
        ...prev,
        { id: `turn_${Date.now()}_${prev.length}`, query: queryText, response: res },
      ]);
      setQuery("");
      setActiveHistoryId(null);
      setQueryRunId((n) => n + 1);
      if (accessToken) {
        fetchSearchHistory(undefined, accessToken)
          .then((hist) => setHistoryItems(hist.items))
          .catch(() => {});
      }
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 80);
    } catch (err) {
      setQueryRunId((n) => n + 1);
      if (err instanceof ApiError) {
        setApiError({
          status: err.status,
          message: err.message,
          retryAfterSeconds: err.retryAfterSeconds,
        });
      } else {
        setApiError({
          status: 503,
          message:
            "Unable to reach the verification server. Please check your connection and try again.",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetHome = () => {
    setSelectedService(null);
    setQuery("");
    setChatTurns([]);
    setApiError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAccessToken(undefined);
    setUserEmail(null);
    setIsAdmin(false);
    setHistoryItems([]);
    setActiveHistoryId(null);
    handleResetHome();
  };

  const activeSourceCount = sources.filter((s) => s.status === "active").length;
  const visibleHistoryItems = accessToken ? historyItems : [];

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen overflow-hidden bg-background">
        {Boolean(userEmail) && (
          <ChatSidebar
            openDesktop={sidebarDesktopOpen}
            openMobile={sidebarMobileOpen}
            onCloseMobile={() => setSidebarMobileOpen(false)}
            onToggleDesktop={() => setSidebarDesktopOpen((v) => !v)}
            historyItems={visibleHistoryItems}
            historyLoading={historyLoading}
            activeHistoryId={activeHistoryId}
            onNewChat={handleResetHome}
            onSelectHistory={(item) => {
              setQuery("");
              setLastSubmittedQuery(item.query_text);
              setChatTurns([
                { id: item.id, query: item.query_text, response: item.response_json },
              ]);
              setActiveHistoryId(item.id);
              setApiError(null);
              setQueryRunId((n) => n + 1);
            }}
            userEmail={userEmail}
            isAdmin={isAdmin}
            onOpenAuth={() => setAuthOpen(true)}
            onSignOut={handleSignOut}
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <Header
            activeSourceCount={activeSourceCount}
            onOpenSources={() => setSourcesOpen(true)}
            sidebarOpen={sidebarDesktopOpen}
            onToggleSidebar={() => {
              if (window.innerWidth >= 1024) {
                setSidebarDesktopOpen((v) => !v);
              } else {
                setSidebarMobileOpen((v) => !v);
              }
            }}
            isLoggedIn={Boolean(userEmail)}
            onOpenAuth={() => setAuthOpen(true)}
            isAdmin={isAdmin}
            onResetHome={handleResetHome}
          />
          <div className="no-print">
            <PiiSafetyBanner />
          </div>

        <main
          id="main-content"
          className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-3 pt-7 pb-24 sm:px-6 sm:pt-10 print:max-w-none print:space-y-0 print:p-0"
        >
          {/* Compact Trust-First Hero */}
          <section className="no-print mx-auto max-w-3xl space-y-3 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-bold text-accent">
              <ShieldCheck size={14} weight="fill" aria-hidden="true" />
              <span>Zero-Cost • Source-Verified • Anti-Hallucination</span>
            </div>

            <h1 className="font-display text-2xl leading-tight font-extrabold tracking-tight text-foreground text-balance sm:text-4xl">
              Complete Government Paperwork Right on Your First Visit
            </h1>

            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Get step-by-step official instructions, interactive document
              checklists, clickable government portal links, and visible{" "}
              <span className="font-semibold text-foreground">Last Verified</span>{" "}
              dates — without searching confusing portals.
            </p>

            {/* Role-Aware CTA: Landing Sign-In for Guests vs Quick Status for Logged-In */}
            <div className="pt-2">
              {!userEmail ? (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAuthOpen(true)}
                    className="min-h-11 cursor-pointer rounded-xl bg-accent px-6 text-sm font-bold text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover"
                  >
                    Sign In / Create Account to Ask AI
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourcesOpen(true)}
                    className="min-h-11 cursor-pointer rounded-xl border border-border-strong bg-surface px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
                  >
                    Browse {activeSourceCount} Official Portals
                  </button>
                </div>
              ) : isAdmin ? (
                <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-border bg-surface/90 px-3.5 py-2 text-xs shadow-xs">
                  <span className="text-muted-foreground">
                    Admin session active (
                    <strong className="font-semibold text-foreground">
                      {userEmail}
                    </strong>
                    )
                  </span>
                  <Link
                    href="/admin"
                    className="rounded-lg bg-accent px-2.5 py-1 font-bold text-accent-foreground transition-colors hover:bg-accent-hover"
                  >
                    Open Admin Console
                  </Link>
                </div>
              ) : null}
            </div>
          </section>

          {/* 4 Department Cards (Click any department to view its services below) */}
          <div className="no-print">
            <ServiceCardsGrid
              selectedService={selectedService}
              onSelectService={setSelectedService}
              isLoggedIn={Boolean(userEmail)}
              onSelectSubService={(subQuery, cat) => {
                setSelectedService(cat);
                setQuery(subQuery);
                executeQuery(subQuery, cat);
              }}
              onOpenAuth={() => setAuthOpen(true)}
            />
          </div>

          {/* AI Query Bar & Multi-Turn Chat Thread (Unlocked After User Login) */}
          {userEmail && (
            <>
              {chatTurns.length === 0 && (
                <section aria-label="Ask GovGuide search" className="no-print">
                  <SmartSearchBar
                    query={query}
                    onQueryChange={setQuery}
                    selectedService={selectedService}
                    onSelectService={setSelectedService}
                    onSubmit={executeQuery}
                    isLoading={isLoading}
                  />
                </section>
              )}

              <div ref={resultsRef} className="scroll-mt-24 space-y-6">
                {chatTurns.map((turn) => (
                  <div key={turn.id} className="space-y-4">
                    {/* Citizen Question Bubble */}
                    <div className="no-print flex justify-end">
                      <div className="max-w-2xl rounded-2xl rounded-tr-sm bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground shadow-xs">
                        {turn.query}
                      </div>
                    </div>

                    {turn.response.found ? (
                      <AnswerCard
                        response={turn.response}
                        queryText={turn.query}
                        onOpenReport={() => {
                          setReportTarget({ query: turn.query, response: turn.response });
                          setReportOpen(true);
                        }}
                      />
                    ) : (
                      <SafeFallbackCard
                        response={turn.response}
                        onTrySuggested={(prompt, cat) => {
                          setSelectedService(cat);
                          setQuery(prompt);
                          executeQuery(prompt, cat);
                        }}
                      />
                    )}
                  </div>
                ))}

                <AnimatePresence mode="wait">
                  {isLoading && <ColdStartLoader key="loader" />}

                  {!isLoading && apiError && (
                    <ApiErrorAlert
                      key={`error-${queryRunId}-${apiError.status}`}
                      status={apiError.status}
                      message={apiError.message}
                      retryAfterSeconds={apiError.retryAfterSeconds}
                      onRetry={() => {
                        if (lastSubmittedQuery) {
                          executeQuery(
                            lastSubmittedQuery,
                            selectedService ?? undefined
                          );
                        }
                      }}
                    />
                  )}
                </AnimatePresence>
              </div>

              {/* Follow-up Search Bar pinned below conversation like ChatGPT */}
              {chatTurns.length > 0 && (
                <section
                  aria-label="Ask a follow-up question"
                  className="no-print sticky bottom-3 z-20 rounded-2xl bg-background/90 pt-2 backdrop-blur-md"
                >
                  <SmartSearchBar
                    query={query}
                    onQueryChange={setQuery}
                    selectedService={selectedService}
                    onSelectService={setSelectedService}
                    onSubmit={executeQuery}
                    isLoading={isLoading}
                  />
                </section>
              )}
            </>
          )}

          {/* Compact Trust Pillars Footer Note (shown before first search to avoid empty space) */}
          {chatTurns.length === 0 && !isLoading && !apiError && (
            <section
              aria-label="GovGuide safety guarantees"
              className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3"
            >
              {[
                {
                  title: "Official Portals Only",
                  body: "Strictly grounded in active NADRA, DGIP, Excise, and e-Khidmat guides — never social media rumors.",
                },
                {
                  title: "Zero Personal Data Stored",
                  body: "Automatic client & server filters block CNIC, Passport, and OTP inputs before they leave your screen.",
                },
                {
                  title: "Daily Verification Checks",
                  body: "Every guide displays a Last Verified date and lets citizens flag outdated fees or rules in one click.",
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-border bg-surface/80 p-4"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle
                      size={17}
                      weight="fill"
                      className="shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <h2 className="font-display text-sm font-bold text-foreground">
                      {pillar.title}
                    </h2>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {pillar.body}
                  </p>
                </div>
              ))}
            </section>
          )}
        </main>

        <footer className="no-print border-t border-border bg-surface/80 py-5">
          <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-3 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left">
            <p>
              <strong className="font-semibold text-foreground">GovGuide MVP</strong>{" "}
              — Source-verified citizen guidance. Always confirm final fees on the
              linked official portal.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setSourcesOpen(true)}
                className="cursor-pointer font-semibold text-accent underline-offset-4 hover:underline"
              >
                View {sources.length} Official Sources
              </button>
              <Link
                href="/login"
                className="font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Citizen / Admin Login
              </Link>
              <Link
                href="/admin"
                className="font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Admin Console
              </Link>
            </div>
          </div>
        </footer>

        <ReportOutdatedModal
          open={reportOpen}
          onOpenChange={setReportOpen}
          response={reportTarget?.response ?? null}
          queryText={reportTarget?.query ?? lastSubmittedQuery}
        />

        <OfficialSourcesDrawer
          open={sourcesOpen}
          onOpenChange={setSourcesOpen}
          sources={sources}
        />

        <SearchHistoryDrawer
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          items={visibleHistoryItems}
          loading={historyLoading}
          userEmail={userEmail}
          onOpenAuth={() => setAuthOpen(true)}
          onSelectHistory={(item) => {
            setQuery("");
            setLastSubmittedQuery(item.query_text);
            setChatTurns([
              { id: item.id, query: item.query_text, response: item.response_json },
            ]);
            setApiError(null);
            setQueryRunId((n) => n + 1);
          }}
        />

        <AuthModal open={authOpen} onOpenChange={setAuthOpen} />

        <DevStateSimulator scenario={scenario} onChangeScenario={setScenario} />
        </div>
      </div>
    </MotionConfig>
  );
}
