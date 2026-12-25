"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  EnvelopeSimple,
  GoogleLogo,
  LockKey,
  ShieldCheck,
  UserCircle,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { adminLogin } from "@/lib/api";
import { supabase } from "@/lib/supabase";

interface AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  redirectPath?: string;
}

export function AuthModal({
  open,
  onOpenChange,
  onSuccess,
  redirectPath = "/",
}: AuthModalProps) {
  const router = useRouter();
  const [portalRole, setPortalRole] = useState<"citizen" | "admin">("citizen");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    if (!supabase) {
      setError("Supabase client is not configured.");
      return;
    }
    setError(null);
    setLoading(true);
    const { error: authErr } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo:
          typeof window !== "undefined"
            ? `${window.location.origin}${redirectPath}`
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
        onOpenChange(false);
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
        onOpenChange(false);
        onSuccess?.();
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        if (data.session) {
          onOpenChange(false);
          onSuccess?.();
        } else {
          setNotice(
            "Account created! Please check your email inbox to confirm your address, then sign in."
          );
        }
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Authentication failed. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-surface p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <ShieldCheck size={22} weight="fill" aria-hidden="true" />
              </span>
              <div>
                <Dialog.Title className="font-display text-lg font-extrabold text-foreground">
                  {portalRole === "admin"
                    ? "Admin Console Sign In"
                    : mode === "signin"
                      ? "Citizen Sign In"
                      : "Create Citizen Account"}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-muted-foreground">
                  {portalRole === "admin"
                    ? "Fixed administrator credentials required."
                    : "Unlock AI search, document checklists & saved history."}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close authentication modal"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X size={18} weight="bold" />
              </button>
            </Dialog.Close>
          </div>

          {/* Single Unified Toggle: Citizen Login vs Admin Login */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-surface-muted p-1">
            <button
              type="button"
              onClick={() => {
                setPortalRole("citizen");
                setError(null);
                setNotice(null);
              }}
              className={`flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                portalRole === "citizen"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <UserCircle size={15} weight="duotone" />
              <span>Citizen Login</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPortalRole("admin");
                setMode("signin");
                setError(null);
                setNotice(null);
              }}
              className={`flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                portalRole === "admin"
                  ? "bg-surface text-accent shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ShieldCheck size={15} weight="fill" />
              <span>Admin Login</span>
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {portalRole === "citizen" && (
              <>
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-border-strong bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60"
                >
                  <GoogleLogo size={18} weight="bold" className="text-accent" aria-hidden="true" />
                  <span>Continue with Google</span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="grow border-t border-border" />
                  <span className="mx-3 shrink text-xs font-medium text-muted-foreground uppercase">
                    or with email
                  </span>
                  <div className="grow border-t border-border" />
                </div>

                <div className="grid grid-cols-2 rounded-xl bg-surface-muted p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                      setNotice(null);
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
                      setNotice(null);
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
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  {portalRole === "admin" ? "Admin Username" : "Email Address"}
                </label>
                <div className="relative">
                  <EnvelopeSimple
                    size={17}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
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
                  htmlFor="auth-password"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  Password
                </label>
                <div className="relative">
                  <LockKey
                    size={17}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={portalRole === "admin" ? 4 : 6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      portalRole === "admin"
                        ? "Enter admin password"
                        : "Minimum 6 characters"
                    }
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
                  ? "Please wait..."
                  : portalRole === "admin"
                    ? "Sign In to Admin Console"
                    : mode === "signin"
                      ? "Sign In"
                      : "Create Free Account"}
              </button>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
