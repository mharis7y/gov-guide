"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  EnvelopeSimple,
  GoogleLogo,
  LockKey,
  ShieldCheck,
  UserCircle,
  WarningCircle,
} from "@phosphor-icons/react";
import { adminLogin } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [portalRole, setPortalRole] = useState<"citizen" | "admin">("citizen");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        const role =
          data.session.user?.app_metadata?.role ||
          data.session.user?.user_metadata?.role;
        router.replace(role === "admin" ? "/admin" : "/");
      }
    });
  }, [router]);

  const handleGoogleLogin = async () => {
    if (!supabase) {
      setError("Supabase client is not configured.");
      return;
    }
    setError(null);
    setLoading(true);
    const target = portalRole === "admin" ? "/admin" : "/";
    const { error: authErr } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo:
          typeof window !== "undefined"
            ? `${window.location.origin}${target}`
            : undefined,
      },
    });
    if (authErr) {
      setError(authErr.message);
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (portalRole === "admin") {
        const res = await adminLogin(email.trim(), password);
        sessionStorage.setItem("govguide-admin-token", res.access_token);
        sessionStorage.setItem("govguide-admin-email", res.email);
        router.push("/admin");
        return;
      }

      if (!supabase) {
        setError("Supabase client is not configured.");
        return;
      }

      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        router.push("/");
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        if (data.session) {
          router.push("/");
        } else {
          setNotice(
            "Account created! Please check your email inbox to confirm your address, then sign in."
          );
        }
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft size={15} weight="bold" />
            <span>Back to GovGuide</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold text-foreground">
            <ShieldCheck size={18} weight="fill" className="text-accent" />
            GovGuide
          </span>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-6 shadow-xl">
          {/* Role Selector: Citizen vs Admin */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface-muted p-1">
            <button
              type="button"
              onClick={() => {
                setPortalRole("citizen");
                setError(null);
                setNotice(null);
              }}
              className={`flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                portalRole === "citizen"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <UserCircle size={16} weight="duotone" />
              <span>Citizen Portal</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPortalRole("admin");
                setMode("signin");
                setError(null);
                setNotice(null);
              }}
              className={`flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                portalRole === "admin"
                  ? "bg-surface text-accent shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ShieldCheck size={16} weight="fill" />
              <span>Admin Console</span>
            </button>
          </div>

          <div className="mt-5">
            <h1 className="font-display text-xl font-extrabold text-foreground">
              {portalRole === "admin"
                ? "Admin Portal Sign In"
                : mode === "signin"
                  ? "Citizen Sign In"
                  : "Create Citizen Account"}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {portalRole === "admin"
                ? "Restricted to authorized department administrators (RBAC verified)."
                : "Save document checklists, revisit past searches, and report outdated info."}
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {portalRole === "citizen" && (
              <>
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-border-strong bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60"
                >
                  <GoogleLogo size={18} weight="bold" className="text-accent" />
                  <span>Continue with Google</span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="grow border-t border-border" />
                  <span className="mx-3 shrink text-xs font-medium text-muted-foreground uppercase">
                    or with email
                  </span>
                  <div className="grow border-t border-border" />
                </div>
              </>
            )}

            {portalRole === "citizen" && (
              <div className="grid grid-cols-2 rounded-xl bg-surface-muted p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                  }}
                  className={`min-h-9 cursor-pointer rounded-lg text-xs font-bold transition-colors ${
                    mode === "signin"
                      ? "bg-surface text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                  }}
                  className={`min-h-9 cursor-pointer rounded-lg text-xs font-bold transition-colors ${
                    mode === "signup"
                      ? "bg-surface text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  Email Address
                </label>
                <div className="relative">
                  <EnvelopeSimple
                    size={17}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    id="login-email"
                    type={portalRole === "admin" ? "text" : "email"}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      portalRole === "admin" ? "admin" : "citizen@example.com"
                    }
                    className="min-h-11 w-full rounded-xl border border-border bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  Password
                </label>
                <div className="relative">
                  <LockKey
                    size={17}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    id="login-password"
                    type="password"
                    required
                    minLength={portalRole === "admin" ? 4 : 6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="min-h-11 w-full rounded-xl border border-border bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2.5 text-xs font-medium text-danger"
                >
                  <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="rounded-xl border border-accent/30 bg-accent-soft px-3 py-2.5 text-xs font-medium text-accent">
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="min-h-11 w-full cursor-pointer rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {loading
                  ? "Authenticating..."
                  : portalRole === "admin"
                    ? "Sign In to Admin Console"
                    : mode === "signin"
                      ? "Sign In"
                      : "Create Free Account"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
