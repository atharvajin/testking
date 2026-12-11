"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AuthFrame from "@/components/AuthFrame";
import Captcha from "@/components/Captcha";
import PasswordField from "@/components/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { googleSignIn } from "@/lib/auth-actions";
import { safeNext } from "@/lib/exam";
import { loginDestinationLabel } from "@/lib/login-destination";

function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const destination = params.get("next") ? loginDestinationLabel(next) ?? "your requested page" : null;
  const destinationRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!destination) return;
    destinationRef.current?.focus({ preventScroll: true });
    destinationRef.current?.scrollIntoView({ block: "nearest" });
  }, [next, destination]);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    let navigating = false;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password"), next, captcha }),
        signal: AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (!result.ok) { setError(result.error); return; }
      navigating = true;
      setOpening(true);
      // One fresh authenticated render, without re-rendering the login form first.
      window.location.replace(safeNext(result.next));
    } catch { setError("Could not connect. Please try again."); }
    finally { if (!navigating) { setBusy(false); setCaptcha(""); setCaptchaReset(value => value + 1); } }
  }
  return <form onSubmit={onSubmit} aria-busy={busy}>
    <FieldGroup>
      {destination && <Alert ref={destinationRef} role="status" tabIndex={-1}><AlertDescription>Sign in to open {destination}. You’ll continue there after signing in.</AlertDescription></Alert>}
      {params.get("blocked") === "1" && <Alert variant="destructive"><AlertDescription>This account is blocked. Contact the administrator.</AlertDescription></Alert>}
      {params.get("confirmation") === "failed" && <Alert variant="destructive"><AlertDescription>The confirmation link has expired or could not be completed. Sign in or request a fresh confirmation email.</AlertDescription></Alert>}
      <Field data-disabled={busy || undefined}>
        <FieldLabel htmlFor="login-email">Email address</FieldLabel>
        <Input id="login-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required disabled={busy}/>
      </Field>
      <PasswordField id="login-password" name="password" autoComplete="current-password" placeholder="Enter your password" maxLength={1000} required disabled={busy}/>
      <Link className="auth-text-link auth-recovery-link" href="/forgot-password">Forgot password?</Link>
      <Captcha key={captchaReset} onToken={setCaptcha}/>
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <Button type="submit" size="lg" disabled={busy || !captcha}>
        {busy && <Spinner data-icon="inline-start"/>}{opening ? "Opening your account…" : busy ? "Signing in…" : "Sign in"}
      </Button>
      {process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1" && <>
        <FieldSeparator>Or</FieldSeparator>
        <Button type="button" variant="outline" disabled={busy} onClick={async () => {
          setBusy(true); setError("");
          try { const result = await googleSignIn(next); if (result.ok) window.location.assign(result.url); else setError(result.error); }
          catch { setError("Could not start Google sign-in."); }
          finally { setBusy(false); }
        }}>Continue with Google</Button>
      </>}
    </FieldGroup>
  </form>;
}
export default function LoginPage() {
  return <AuthFrame title="Sign in" description="Resume your mocks and review your results." footer={<p>New to ILoveMocks? <Link className="auth-text-link" href="/register">Create an account</Link></p>}>
    <Suspense fallback={<p role="status">Loading sign-in…</p>}><LoginForm/></Suspense>
  </AuthFrame>;
}
