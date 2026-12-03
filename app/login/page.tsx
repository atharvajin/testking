"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/exam";

function LoginForm() {
  const supabase = createClient();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "code">("password");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setError(error.message);
        return;
      }
      // Admins go to the admin console; everyone else goes to the dashboard.
      const { data: prof } = await supabase.auth.getUser();
      const isAdmin =
        prof.user?.user_metadata?.is_admin ??
        (await (async () => {
          const s = createClient();
          const { data: p } = await s
            .from("profiles")
            .select("is_admin")
            .eq("id", prof.user?.id)
            .maybeSingle();
          return p?.is_admin ?? false;
        })());
      router.push(isAdmin ? "/admin" : "/dashboard");
      router.refresh();
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (error) {
        setError(error.message);
        return;
      }
      setSent(true);
      setMessage("Check your email for a six-digit code.");
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: code.trim(),
        type: "email",
      });
      if (error) {
        setError(error.message);
        return;
      }
      // Admins go to the admin console; everyone else goes to the dashboard.
      const { data: prof } = await supabase.auth.getUser();
      const isAdmin =
        prof.user?.user_metadata?.is_admin ??
        (await (async () => {
          const s = createClient();
          const { data: p } = await s
            .from("profiles")
            .select("is_admin")
            .eq("id", prof.user?.id)
            .maybeSingle();
          return p?.is_admin ?? false;
        })());
      router.push(isAdmin ? "/admin" : "/dashboard");
      router.refresh();
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const switchMode = (value: "password" | "code") => {
    setMode(value);
    setSent(false);
    setCode("");
    setError(null);
    setMessage(null);
  };
  return (
    <>
      <div className="auth-tabs" role="tablist" aria-label="Sign-in method">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "password"}
          onClick={() => switchMode("password")}
        >
          Password
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "code"}
          onClick={() => switchMode("code")}
        >
          Email code
        </button>
      </div>
      {mode === "password" ? (
        <form onSubmit={onSubmit} className="auth-form">
          {params.get("confirmation") === "failed" && (
            <p className="notice error" role="alert">
              The confirmation link could not be completed. Please sign in or
              request a fresh confirmation email.
            </p>
          )}
          <div className="field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
            />
          </div>
          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-pen" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      ) : (
        <form
          onSubmit={sent ? verifyCode : sendCode}
          className="auth-form"
        >
          <div className="field">
            <label htmlFor="code-email">Email address</label>
            <input
              id="code-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          {sent && (
            <div className="field">
              <label htmlFor="code">Six-digit code</label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
              />
            </div>
          )}
          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="notice success" role="status">
              {message}
            </p>
          )}
          <button className="btn btn-pen" disabled={busy}>
            {busy
              ? "Please wait…"
              : sent
                ? "Sign in with code"
                : "Email me a code"}
          </button>
        </form>
      )}
      {process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1" && (
        <button
          type="button"
          className="btn btn-ghost space-top"
          onClick={() =>
            supabase.auth.signInWithOAuth({
              provider: "google",
              options: {
                redirectTo:
                  window.location.origin +
                  "/auth/callback?next=" +
                  encodeURIComponent(next),
              },
            })
          }
        >
          Continue with Google
        </button>
      )}
    </>
  );
}
export default function LoginPage() {
  return (
    <div className="auth-page auth-page--login">
      <section className="sheet auth-card">
        <h1>Welcome back.</h1>
        <p className="muted">
          Sign in to continue your practice and review results.
        </p>
        <Suspense
          fallback={
            <p className="space-top" role="status">
              Loading sign-in…
            </p>
          }
        >
          <LoginForm />
        </Suspense>
        <p className="auth-switch muted small">
          New here?{" "}
          <Link className="inline-link" href="/register">
            Create a free account
          </Link>
        </p>
      </section>
      <p className="muted small space-top">
        Your saved answers and previous results stay with your account.
      </p>
    </div>
  );
}
