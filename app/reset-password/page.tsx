"use client";
import Link from "next/link";
import { useState } from "react";
import { updateOwnPassword } from "@/lib/auth-actions";
import AuthFrame from "@/components/AuthFrame";
import PasswordField from "@/components/PasswordField";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

export default function ResetPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const [done, setDone] = useState(false);
  return <AuthFrame recovery title={done ? "Password updated" : "Choose a new password"} description={done ? "Sign in again on your devices with your new password." : "Open the secure link from your recovery email first."} footer={<Link className="auth-text-link" href="/forgot-password">Request a fresh reset link</Link>}>
    {done ? <FieldGroup><Alert role="status"><AlertTitle>Your password has changed</AlertTitle><AlertDescription>Your other sessions have been signed out.</AlertDescription></Alert><Button render={<Link href="/login"/>} nativeButton={false} size="lg">Sign in</Button></FieldGroup> : <form aria-busy={busy} onSubmit={async event => {
      event.preventDefault(); const form = new FormData(event.currentTarget);
      if (form.get("password") !== form.get("confirm")) { setMismatch(true); setError("Passwords do not match."); return; }
      setBusy(true); setError(""); setMismatch(false);
      try { const result = await updateOwnPassword(form.get("password"), form.get("confirm")); if (result.ok) setDone(true); else setError(result.error || "Could not update your password."); }
      catch { setError("Could not update your password. Please retry."); }
      finally { setBusy(false); }
    }}><FieldGroup>
      <PasswordField id="new-password" name="password" label="New password" description="Use at least 8 characters." minLength={8} maxLength={1000} required autoComplete="new-password" disabled={busy}/>
      <PasswordField id="confirm-password" name="confirm" label="Confirm password" minLength={8} maxLength={1000} required autoComplete="new-password" disabled={busy} aria-invalid={mismatch || undefined} onChange={() => setMismatch(false)}/>
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <Button size="lg" type="submit" disabled={busy}>{busy && <Spinner data-icon="inline-start"/>}{busy ? "Updating…" : "Update password"}</Button>
    </FieldGroup></form>}
  </AuthFrame>;
}
