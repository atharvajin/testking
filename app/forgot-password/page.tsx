"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sendPasswordRecovery } from "@/lib/auth-actions";
import AuthFrame from "@/components/AuthFrame";
import Captcha from "@/components/Captcha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [reset, setReset] = useState(0);
  useEffect(() => { if (new URL(window.location.href).searchParams.get("expired") === "1") setError("This recovery link has expired or was already used. Request a fresh link."); }, []);
  return <AuthFrame recovery title="Reset your password" description="Enter your account email to request a secure reset link." footer={<Link className="auth-text-link" href="/login">Back to sign in</Link>}>
    <form aria-busy={busy} onSubmit={async event => {
      event.preventDefault(); const email = new FormData(event.currentTarget).get("email");
      setBusy(true); setError(""); setMessage("");
      try { const result = await sendPasswordRecovery(email, captcha); if (!result.ok) setError(result.error || "Could not request a reset link."); else setMessage(result.message || ""); }
      catch { setError("Could not connect. Please try again."); }
      finally { setBusy(false); setCaptcha(""); setReset(value => value + 1); }
    }}><FieldGroup>
      <Field data-disabled={busy || undefined}><FieldLabel htmlFor="recovery-email">Email address</FieldLabel><Input id="recovery-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" maxLength={254} disabled={busy}/></Field>
      <Captcha key={reset} onToken={setCaptcha}/>
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {message && <Alert role="status"><AlertTitle>Check your inbox</AlertTitle><AlertDescription>{message}</AlertDescription></Alert>}
      <Button size="lg" type="submit" disabled={busy || !captcha}>{busy && <Spinner data-icon="inline-start"/>}{busy ? "Sending…" : "Send reset link"}</Button>
    </FieldGroup></form>
  </AuthFrame>;
}
