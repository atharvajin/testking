"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAccount } from "@/lib/auth-actions";
import AuthFrame from "@/components/AuthFrame";
import Captcha from "@/components/Captcha";
import PasswordField from "@/components/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [terms, setTerms] = useState(false);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await createAccount(form.get("name"), form.get("email"), form.get("password"), captcha, terms);
      if (!result.ok) {
        if ("error" in result) setError(result.error || "");
        if ("message" in result) setMessage(result.message || "");
        return;
      }
      router.push(result.next); router.refresh();
    } catch { setError("Could not connect. Please try again."); }
    finally { setBusy(false); setCaptcha(""); setCaptchaReset(value => value + 1); }
  }
  return <AuthFrame title="Create your account" description="Free practice, saved results and your own mistake notebook." footer={<p>Already have an account? <Link className="auth-text-link" href="/login">Sign in</Link></p>}>
    <form onSubmit={onSubmit} aria-busy={busy}>
      <FieldGroup>
        <Field data-disabled={busy || undefined}>
          <FieldLabel htmlFor="signup-name">Your name</FieldLabel>
          <Input id="signup-name" name="name" autoComplete="name" placeholder="Your full name" maxLength={120} required disabled={busy}/>
        </Field>
        <Field data-disabled={busy || undefined}>
          <FieldLabel htmlFor="signup-email">Email address</FieldLabel>
          <Input id="signup-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required disabled={busy}/>
        </Field>
        <PasswordField id="signup-password" name="password" autoComplete="new-password" placeholder="Create a password" description="Use at least 8 characters." minLength={8} maxLength={1000} required disabled={busy}/>
        <Field orientation="horizontal" data-disabled={busy || undefined}>
          <Checkbox id="signup-terms" checked={terms} onCheckedChange={value => setTerms(value === true)} required disabled={busy}/>
          <FieldLabel htmlFor="signup-terms"><span>I agree to the <Link className="auth-text-link" href="/terms">Terms</Link> and <Link className="auth-text-link" href="/privacy">Privacy Policy</Link>.</span></FieldLabel>
        </Field>
        <Captcha key={captchaReset} onToken={setCaptcha}/>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        {message && <Alert role="status"><AlertTitle>Check your inbox</AlertTitle><AlertDescription>{message}</AlertDescription></Alert>}
        <Button size="lg" type="submit" disabled={busy || !captcha || !terms}>
          {busy && <Spinner data-icon="inline-start"/>}{busy ? "Creating account…" : "Create free account"}
        </Button>
      </FieldGroup>
    </form>
  </AuthFrame>;
}
