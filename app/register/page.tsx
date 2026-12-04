"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { finishGuestSignIn } from "@/lib/guest-actions";

export default function RegisterPage() {
  const supabase = createClient();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name.trim() },
          emailRedirectTo: window.location.origin + "/auth/callback",
        },
      });
      if (error) {
        setError(error.message);
        return;
      }
      if (!data.session) {
        setMessage("Check your email to confirm your account, then sign in.");
        return;
      }
      await supabase.rpc("log_event", {
        p_name: "signed_up",
        p_attempt_id: null,
        p_props: {},
      });
      const claim = await finishGuestSignIn();
      if (!claim.ok) { setError(claim.error ?? "Could not link your result."); return; }
      router.push(claim.next ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="sheet auth-card">
        <span className="chip">Free account · No card</span>
        <h1>A fresh answer sheet.</h1>
        <p className="muted">
          Create your account. Every mock, result and solution is included.
        </p>
        <form className="auth-form" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="name">Your name</label>
            <input
              id="name"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="How should we address you?"
            />
          </div>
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
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
            />
          </div>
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
            {busy ? "Creating account…" : "Create free account"}
          </button>
        </form>
        <p className="auth-switch muted small">
          Already have an account?{" "}
          <Link className="inline-link" href="/login">
            Sign in
          </Link>
        </p>
      </section>
    </div>
  );
}
