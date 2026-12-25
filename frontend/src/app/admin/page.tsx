"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  FileText,
  Flag,
  ShieldCheck,
  UploadSimple,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import {
  ApiError,
  adminListDocs,
  adminListReports,
  adminUpdateReport,
  adminUploadDoc,
} from "@/lib/api";
import { supabase } from "@/lib/supabase";
import type {
  AdminDocRecord,
  AdminReportRecord,
  DepartmentSlug,
} from "@/lib/types";
import { AuthModal } from "@/components/AuthModal";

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

export default function AdminConsolePage() {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const [activeDept, setActiveDept] = useState<DepartmentSlug>("nadra");
  const [docs, setDocs] = useState<AdminDocRecord[]>([]);
  const [reports, setReports] = useState<AdminReportRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Upload state
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState(DEPARTMENTS[0].defaultUrl);
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setAccessToken(data.session?.access_token ?? null);
      setUserEmail(data.session?.user?.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccessToken(session?.access_token ?? null);
      setUserEmail(session?.user?.email ?? null);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [docsRes, reportsRes] = await Promise.all([
        adminListDocs(activeDept, accessToken),
        adminListReports(accessToken),
      ]);
      setDocs(docsRes.documents);
      setReports(reportsRes.reports);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to load admin data.");
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, activeDept]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    Promise.all([adminListDocs(activeDept, accessToken), adminListReports(accessToken)])
      .then(([docsRes, reportsRes]) => {
        if (!active) return;
        setDocs(docsRes.documents);
        setReports(reportsRes.reports);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load admin data.");
      });
    return () => {
      active = false;
    };
  }, [accessToken, activeDept]);

  const handleDeptChange = (slug: DepartmentSlug) => {
    setActiveDept(slug);
    const meta = DEPARTMENTS.find((d) => d.slug === slug);
    if (meta) setSourceUrl(meta.defaultUrl);
    setSuccessMsg(null);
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

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
            >
              <ArrowLeft size={15} weight="bold" />
              <span>Citizen Portal</span>
            </Link>
            <div className="flex items-center gap-2">
              <ShieldCheck size={22} weight="fill" className="text-accent" />
              <h1 className="font-display text-base font-extrabold sm:text-lg">
                GovGuide Admin Console
              </h1>
            </div>
          </div>

          <div>
            {accessToken ? (
              <span className="rounded-full border border-border bg-surface-muted px-3 py-1 font-mono text-xs text-muted-foreground">
                {userEmail || "Signed In"}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-xs font-bold text-accent-foreground hover:bg-accent-hover"
              >
                Admin Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {!accessToken ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center">
            <ShieldCheck size={40} weight="duotone" className="mx-auto text-accent" />
            <h2 className="mt-3 font-display text-xl font-extrabold">
              Admin Authentication Required
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Sign in with an account that has <code className="font-mono">role = &apos;admin&apos;</code> in Supabase <code className="font-mono">app_metadata</code>.
            </p>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="mt-5 min-h-11 cursor-pointer rounded-xl bg-accent px-6 text-sm font-bold text-accent-foreground hover:bg-accent-hover"
            >
              Sign In
            </button>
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

            {/* Department Isolation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-border pb-3">
              {DEPARTMENTS.map((dept) => (
                <button
                  key={dept.slug}
                  type="button"
                  onClick={() => handleDeptChange(dept.slug)}
                  className={`min-h-10 cursor-pointer rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm ${
                    activeDept === dept.slug
                      ? "bg-accent text-accent-foreground"
                      : "border border-border bg-surface text-foreground hover:bg-surface-muted"
                  }`}
                >
                  {dept.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Upload / Supersede Department Guide */}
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

              {/* Document Version History + Outdated Reports Queue */}
              <div className="space-y-6 lg:col-span-7">
                <section className="rounded-2xl border border-border bg-surface p-5">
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
                            <div className="flex items-center gap-2">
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
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="rounded-2xl border border-border bg-surface p-5">
                  <div className="flex items-center gap-2">
                    <Flag size={19} weight="duotone" className="text-warning" />
                    <h2 className="font-display text-base font-bold">
                      Outdated Info &amp; Drift Triage ({reports.length})
                    </h2>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {reports.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No citizen reports or drift alerts in queue.
                      </p>
                    ) : (
                      reports.map((rep) => (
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
                          {rep.user_note && (
                            <p className="mt-1.5 text-muted-foreground">{rep.user_note}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </div>
          </>
        )}
      </main>

      <AuthModal open={authOpen} onOpenChange={setAuthOpen} onSuccess={loadData} />
    </div>
  );
}
