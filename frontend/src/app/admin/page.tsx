"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowSquareOut,
  ChartBar,
  CheckCircle,
  FileText,
  Flag,
  FolderOpen,
  List,
  LockSimple,
  ShieldCheck,
  SignOut,
  UploadSimple,
  WarningCircle,
  X,
  XCircle,
} from "@phosphor-icons/react";
import {
  ApiError,
  adminGetStats,
  adminListDocs,
  adminListReports,
  adminLogin,
  adminReindexDept,
  adminTriggerVercelDeploy,
  adminUpdateReport,
  adminUploadDoc,
} from "@/lib/api";
import type {
  AdminDocRecord,
  AdminReportRecord,
  AdminStats,
  DepartmentSlug,
} from "@/lib/types";

const DEPARTMENTS: { slug: DepartmentSlug; label: string; defaultUrl: string }[] = [
  {
    slug: "nadra",
    label: "NADRA (CNIC)",
    defaultUrl: "https://www.nadra.gov.pk/identityDocument/cnic",
  },
  {
    slug: "dgip_passport",
    label: "DGIP (Passport)",
    defaultUrl: "https://dgip.gov.pk/eServices/online-passport.php",
  },
  {
    slug: "vehicle_traffic",
    label: "KP Excise (Vehicle)",
    defaultUrl: "https://www.kpexcise.gov.pk/new/mvtax/",
  },
  {
    slug: "domicile",
    label: "KP Domicile",
    defaultUrl: "https://pmru.kp.gov.pk/e-domicile.php",
  },
];

type AdminSection = "overview" | "departments" | "triage";

const adminStorageListeners = new Set<() => void>();
function subscribeAdminStorage(cb: () => void) {
  adminStorageListeners.add(cb);
  return () => {
    adminStorageListeners.delete(cb);
  };
}
function notifyAdminStorage() {
  adminStorageListeners.forEach((cb) => cb());
}
function getStoredAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("govguide-admin-token");
}
function getStoredAdminEmail(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("govguide-admin-email");
}
function getServerNull(): null {
  return null;
}

export default function AdminConsolePage() {
  const accessToken = useSyncExternalStore(
    subscribeAdminStorage,
    getStoredAdminToken,
    getServerNull
  );
  const userEmail = useSyncExternalStore(
    subscribeAdminStorage,
    getStoredAdminEmail,
    getServerNull
  );
  const [adminUserInput, setAdminUserInput] = useState("");
  const [adminPassInput, setAdminPassInput] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [section, setSection] = useState<AdminSection>("departments");
  const [activeDept, setActiveDept] = useState<DepartmentSlug>("nadra");
  const [docs, setDocs] = useState<AdminDocRecord[]>([]);
  const [reports, setReports] = useState<AdminReportRecord[]>([]);
  const [reportFilter, setReportFilter] = useState<
    "all" | "open" | "resolved" | "dismissed"
  >("all");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [deployingVercel, setDeployingVercel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Upload state
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState(DEPARTMENTS[0].defaultUrl);
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [docsRes, reportsRes, statsRes] = await Promise.all([
        adminListDocs(activeDept, accessToken),
        adminListReports(accessToken),
        adminGetStats(accessToken),
      ]);
      setDocs(docsRes.documents);
      setReports(reportsRes.reports);
      setStats(statsRes);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        sessionStorage.removeItem("govguide-admin-token");
        sessionStorage.removeItem("govguide-admin-email");
        notifyAdminStorage();
      }
      setError(err instanceof ApiError ? err.message : "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, activeDept]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    Promise.all([
      adminListDocs(activeDept, accessToken),
      adminListReports(accessToken),
      adminGetStats(accessToken),
    ])
      .then(([docsRes, reportsRes, statsRes]) => {
        if (!active) return;
        setDocs(docsRes.documents);
        setReports(reportsRes.reports);
        setStats(statsRes);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          sessionStorage.removeItem("govguide-admin-token");
          sessionStorage.removeItem("govguide-admin-email");
          notifyAdminStorage();
        }
        setError(err instanceof ApiError ? err.message : "Failed to load admin data.");
      });
    return () => {
      active = false;
    };
  }, [accessToken, activeDept]);

  const handleDeptChange = (slug: DepartmentSlug) => {
    setActiveDept(slug);
    setSection("departments");
    const meta = DEPARTMENTS.find((d) => d.slug === slug);
    if (meta) setSourceUrl(meta.defaultUrl);
    setSuccessMsg(null);
    setMobileNavOpen(false);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setUploading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const fd = new FormData();
      if (title.trim()) fd.append("title", title.trim());
      if (sourceUrl.trim()) fd.append("source_url", sourceUrl.trim());
      if (file) {
        fd.append("file", file);
      } else if (content.trim()) {
        fd.append("content", content.trim());
      } else {
        throw new Error("Please attach a PDF/Markdown file or paste policy text.");
      }

      const res = await adminUploadDoc(activeDept, fd, accessToken);
      setSuccessMsg(
        `Indexed v${res.version} (${res.chunks_created} chunks). Previous version superseded & cache cleared.`
      );
      setTitle("");
      setContent("");
      setFile(null);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleClearDeptCache = async () => {
    if (!accessToken) return;
    setError(null);
    setSuccessMsg(null);
    try {
      await adminReindexDept(activeDept, accessToken);
      setSuccessMsg(`Cleared query cache for ${activeDept}.`);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not clear cache.");
    }
  };

  const handleReportStatus = async (
    reportId: string,
    status: "resolved" | "dismissed"
  ) => {
    if (!accessToken) return;
    try {
      await adminUpdateReport(reportId, status, accessToken);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update report.");
    }
  };

  const handleTriggerVercel = async () => {
    if (!accessToken) return;
    setDeployingVercel(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await adminTriggerVercelDeploy(accessToken);
      setSuccessMsg(
        `Vercel frontend deployment triggered (status: ${res.status}${res.job?.id ? `, job: ${res.job.id}` : ""}).`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to trigger Vercel deploy.");
    } finally {
      setDeployingVercel(false);
    }
  };

  const handleSignOut = () => {
    sessionStorage.removeItem("govguide-admin-token");
    sessionStorage.removeItem("govguide-admin-email");
    notifyAdminStorage();
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await adminLogin(adminUserInput.trim(), adminPassInput);
      sessionStorage.setItem("govguide-admin-token", res.access_token);
      sessionStorage.setItem("govguide-admin-email", res.email);
      notifyAdminStorage();
      setAdminPassInput("");
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : "Invalid admin credentials.");
    } finally {
      setLoginLoading(false);
    }
  };

  const openReportCount = reports.filter((r) => r.status === "open").length;
  const filteredReports = reports.filter((r) =>
    reportFilter === "all" ? true : r.status === reportFilter
  );

  const taskbarContent = (
    <div className="flex h-full w-64 flex-col border-r border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <ShieldCheck size={18} weight="fill" />
          </span>
          <div>
            <p className="font-display text-sm font-extrabold text-foreground">
              GovGuide CMS
            </p>
            <p className="font-mono text-[10px] font-bold text-accent uppercase">
              Admin Taskbar
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted lg:hidden"
        >
          <X size={16} weight="bold" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto p-3.5">
        <div className="space-y-1">
          <p className="px-2 font-mono text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
            Workspace
          </p>
          <button
            type="button"
            onClick={() => {
              setSection("overview");
              setMobileNavOpen(false);
            }}
            className={`flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-xs font-bold transition-colors ${
              section === "overview"
                ? "bg-accent text-accent-foreground"
                : "text-foreground hover:bg-surface-muted"
            }`}
          >
            <ChartBar size={17} weight="duotone" />
            <span>Overview &amp; Telemetry</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection("triage");
              setMobileNavOpen(false);
            }}
            className={`flex min-h-10 w-full cursor-pointer items-center justify-between rounded-xl px-3 text-xs font-bold transition-colors ${
              section === "triage"
                ? "bg-accent text-accent-foreground"
                : "text-foreground hover:bg-surface-muted"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Flag size={17} weight="duotone" />
              <span>Report &amp; Drift Triage</span>
            </span>
            {openReportCount > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                  section === "triage"
                    ? "bg-surface text-accent"
                    : "bg-warning-soft text-warning"
                }`}
              >
                {openReportCount}
              </span>
            )}
          </button>
        </div>

        <div className="space-y-1">
          <p className="px-2 font-mono text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
            Departments (Isolated)
          </p>
          {DEPARTMENTS.map((dept) => {
            const selected = section === "departments" && activeDept === dept.slug;
            return (
              <button
                key={dept.slug}
                type="button"
                onClick={() => handleDeptChange(dept.slug)}
                className={`flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  selected
                    ? "bg-accent-soft font-bold text-accent"
                    : "text-foreground hover:bg-surface-muted"
                }`}
              >
                <FolderOpen size={16} weight="duotone" />
                <span>{dept.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="space-y-2 border-t border-border bg-surface-muted/35 p-3.5">
        <Link
          href="/"
          className="flex min-h-9 w-full items-center gap-2 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-muted"
        >
          <ArrowLeft size={14} weight="bold" />
          <span>Citizen Chat UI</span>
        </Link>
        {accessToken && (
          <button
            type="button"
            onClick={handleSignOut}
            className="flex min-h-9 w-full cursor-pointer items-center justify-between rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground hover:border-danger/50 hover:bg-danger-soft hover:text-danger"
          >
            <span className="truncate">{userEmail || "Admin"}</span>
            <SignOut size={15} weight="bold" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {accessToken && (
        <>
          <aside className="hidden shrink-0 lg:block">{taskbarContent}</aside>
          {mobileNavOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
                onClick={() => setMobileNavOpen(false)}
              />
              <div className="relative z-10 h-full">{taskbarContent}</div>
            </div>
          )}
        </>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              {accessToken && (
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open admin taskbar"
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface lg:hidden"
                >
                  <List size={18} weight="bold" />
                </button>
              )}
              <Link
                href="/"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-muted lg:hidden"
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Citizen UI</span>
              </Link>
              <h1 className="font-display text-base font-extrabold sm:text-lg">
                {section === "overview"
                  ? "System Overview & LLM Telemetry"
                  : section === "triage"
                    ? "Outdated Info & Drift Triage"
                    : `Department CMS — ${
                        DEPARTMENTS.find((d) => d.slug === activeDept)?.label
                      }`}
              </h1>
            </div>

            {!accessToken ? (
              <Link
                href="/"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-foreground hover:bg-surface-muted"
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Citizen Portal</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={loadData}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-muted"
              >
                <ArrowClockwise size={14} weight="bold" />
                <span>Refresh</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-7 sm:px-6">
          {!accessToken ? (
            <div className="mx-auto max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
              <div className="text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <LockSimple size={24} weight="duotone" />
                </span>
                <h2 className="mt-3 font-display text-xl font-extrabold">
                  Admin Console Sign In
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Fixed administrator credentials required. Google OAuth and public sign-up are disabled.
                </p>
              </div>

              <form onSubmit={handleAdminLogin} className="mt-5 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Admin Username / Email
                  </label>
                  <input
                    type="text"
                    required
                    value={adminUserInput}
                    onChange={(e) => setAdminUserInput(e.target.value)}
                    placeholder="admin"
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Admin Password
                  </label>
                  <input
                    type="password"
                    required
                    value={adminPassInput}
                    onChange={(e) => setAdminPassInput(e.target.value)}
                    placeholder="Enter admin password"
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
                  />
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
                  >
                    <WarningCircle size={15} weight="fill" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="min-h-11 w-full cursor-pointer rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                >
                  {loginLoading ? "Verifying..." : "Sign In to Admin Console"}
                </button>
              </form>
            </div>
          ) : (
            <>
              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
                >
                  <WarningCircle size={18} weight="fill" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm font-medium text-accent">
                  <CheckCircle size={18} weight="fill" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Overview Stats & Health (Shown only on Overview & Telemetry tab) */}
              {section === "overview" && stats && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl border border-border bg-surface p-4">
                      <p className="font-mono text-[11px] font-bold text-muted-foreground uppercase">
                        Active Guides
                      </p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-accent">
                        {stats.active_docs}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-surface p-4">
                      <p className="font-mono text-[11px] font-bold text-muted-foreground uppercase">
                        Superseded
                      </p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-foreground">
                        {stats.superseded_docs}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-surface p-4">
                      <p className="font-mono text-[11px] font-bold text-muted-foreground uppercase">
                        Open Reports
                      </p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-warning">
                        {stats.open_reports}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-surface p-4">
                      <p className="font-mono text-[11px] font-bold text-muted-foreground uppercase">
                        Cached Queries
                      </p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-foreground">
                        {stats.cached_queries}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                        Groq {stats.llm_events.groq} • Gem {stats.llm_events.gemini} • OR{" "}
                        {stats.llm_events.openrouter}
                      </p>
                    </div>
                  </div>

                  {/* Database Health, Storage & Vercel Deploy Panel */}
                  {stats.health && (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <div className="rounded-2xl border border-border bg-surface p-4">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-bold text-muted-foreground uppercase">
                            Database &amp; pgvector Health
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              stats.health.database === "up"
                                ? "bg-accent-soft text-accent"
                                : "bg-danger-soft text-danger"
                            }`}
                          >
                            {stats.health.database}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-foreground">
                          Supabase PostgreSQL:{" "}
                          <strong className="font-mono">{stats.health.latency_ms} ms</strong>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          pgvector Index:{" "}
                          <strong className="text-foreground">
                            {stats.health.active_chunks} active
                          </strong>{" "}
                          / {stats.health.total_chunks} total chunks
                        </p>
                      </div>

                      <div className="rounded-2xl border border-border bg-surface p-4">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-bold text-muted-foreground uppercase">
                            Storage Usage (Free Tier)
                          </span>
                          <span className="font-mono text-[11px] font-bold text-accent">
                            {stats.health.estimated_mb} / {stats.health.free_tier_limit_mb} MB
                          </span>
                        </div>
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  2,
                                  (stats.health.estimated_mb /
                                    stats.health.free_tier_limit_mb) *
                                    100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {stats.health.history_rows} search history rows • {stats.cached_queries}{" "}
                          cached responses
                        </p>
                      </div>

                      <div className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-4">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-bold text-muted-foreground uppercase">
                            Vercel Frontend Deploy
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              stats.health.vercel_hook_configured
                                ? "bg-accent-soft text-accent"
                                : "bg-surface-muted text-muted-foreground"
                            }`}
                          >
                            {stats.health.vercel_hook_configured ? "Hook Ready" : "Not Set"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleTriggerVercel}
                          disabled={deployingVercel}
                          className="mt-3 min-h-9 w-full cursor-pointer rounded-xl bg-accent px-3 text-xs font-bold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
                        >
                          {deployingVercel
                            ? "Triggering Vercel..."
                            : "Update / Redeploy Vercel"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {section === "departments" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      Isolated scope: <strong className="text-foreground">{activeDept}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleClearDeptCache}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-muted"
                    >
                      <ArrowClockwise size={14} weight="bold" />
                      <span>Clear {activeDept} Cache</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-5">
                      <div className="flex items-center gap-2">
                        <UploadSimple size={19} weight="duotone" className="text-accent" />
                        <h2 className="font-display text-base font-bold">
                          Upload &amp; Supersede Guide
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Updates only <code className="font-mono">{activeDept}</code>. Older versions are marked superseded automatically.
                      </p>

                      <form onSubmit={handleUpload} className="mt-4 space-y-3.5">
                        <div>
                          <label className="mb-1 block text-xs font-semibold">
                            Guide Title
                          </label>
                          <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g., NADRA CNIC Official Guide 2027"
                            className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">
                            Official Source URL
                          </label>
                          <input
                            type="url"
                            required
                            value={sourceUrl}
                            onChange={(e) => setSourceUrl(e.target.value)}
                            className="min-h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">
                            Upload PDF or Markdown File
                          </label>
                          <input
                            type="file"
                            accept=".pdf,.md,.txt"
                            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                            className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface-muted file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">
                            Or Paste Updated Policy Text (Markdown)
                          </label>
                          <textarea
                            rows={5}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="## Eligibility&#10;..."
                            className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={uploading}
                          className="min-h-11 w-full cursor-pointer rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                        >
                          {uploading ? "Indexing & Superseding..." : "Publish New Version"}
                        </button>
                      </form>
                    </section>

                    <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-7">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileText size={19} weight="duotone" className="text-accent" />
                          <h2 className="font-display text-base font-bold">
                            Department Versions ({docs.length})
                          </h2>
                        </div>
                        {loading && (
                          <span className="font-mono text-xs text-muted-foreground">
                            Refreshing...
                          </span>
                        )}
                      </div>
                      <div className="mt-3 space-y-2">
                        {docs.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            No documents found for {activeDept}.
                          </p>
                        ) : (
                          docs.map((doc) => (
                            <div
                              key={doc.id}
                              className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-background p-3 sm:flex-row sm:items-center"
                            >
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-foreground">
                                    v{doc.version}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                      doc.status === "active"
                                        ? "bg-accent-soft text-accent"
                                        : "bg-surface-muted text-muted-foreground"
                                    }`}
                                  >
                                    {doc.status}
                                  </span>
                                  <span className="text-sm font-semibold text-foreground">
                                    {doc.title}
                                  </span>
                                </div>
                                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                  SHA-256: {doc.content_hash.slice(0, 12)} • Verified:{" "}
                                  {doc.last_verified_at.slice(0, 10)}
                                </p>
                              </div>
                              <a
                                href={doc.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                              >
                                <span>Portal</span>
                                <ArrowSquareOut size={13} weight="bold" />
                              </a>
                            </div>
                          ))
                        )}
                      </div>
                    </section>
                  </div>
                </div>
              )}

              {(section === "triage" || section === "overview") && (
                <section className="rounded-2xl border border-border bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Flag size={19} weight="duotone" className="text-warning" />
                      <h2 className="font-display text-base font-bold">
                        Outdated Info &amp; Drift Triage ({filteredReports.length})
                      </h2>
                    </div>
                    <div className="flex gap-1 rounded-lg bg-surface-muted p-1">
                      {(["all", "open", "resolved", "dismissed"] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setReportFilter(f)}
                          className={`cursor-pointer rounded-md px-2.5 py-1 font-mono text-[11px] font-bold capitalize ${
                            reportFilter === f
                              ? "bg-surface text-foreground shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {filteredReports.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No reports matching filter &ldquo;{reportFilter}&rdquo;.
                      </p>
                    ) : (
                      filteredReports.map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-xl border border-border bg-background p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-surface-muted px-2 py-0.5 font-mono font-bold uppercase">
                                {rep.department_slug}
                              </span>
                              <span className="font-semibold text-foreground">
                                {rep.issue_type}
                              </span>
                              <span className="font-mono text-[11px] text-muted-foreground">
                                ({rep.status})
                              </span>
                            </div>
                            {rep.status === "open" && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleReportStatus(rep.id, "resolved")}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 font-bold text-accent hover:bg-accent hover:text-accent-foreground"
                                >
                                  <CheckCircle size={13} weight="bold" />
                                  Resolve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReportStatus(rep.id, "dismissed")}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-surface-muted px-2.5 py-1 font-bold text-muted-foreground hover:text-foreground"
                                >
                                  <XCircle size={13} weight="bold" />
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </div>
                          {rep.query_text && (
                            <p className="mt-1 font-medium text-foreground">
                              Query: {rep.query_text}
                            </p>
                          )}
                          {rep.user_note && (
                            <p className="mt-1 text-muted-foreground">{rep.user_note}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>

    </div>
  );
}
