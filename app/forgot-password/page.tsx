"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  useEffect(()=>{if(new URL(window.location.href).searchParams.get("expired")==="1")setError("This recovery link has expired or was already used. Request a fresh link.");},[]);
  return <div className="auth-page"><section className="sheet auth-card"><h1>Reset your password.</h1><p className="muted">Enter your account email. We’ll send a secure password-reset link.</p><form className="auth-form" onSubmit={async event=>{event.preventDefault();const email=String(new FormData(event.currentTarget).get("email")??"").trim();setBusy(true);setError("");setMessage("");try{const {error}=await createClient().auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/auth/callback?next=/reset-password"});if(error){setError(error.status===429?"Too many requests. Please wait before trying again.":"Could not send the reset link. Please try again.");return;}setMessage("If an account exists for this email, a reset link is on its way. Open it in this browser.");}catch{setError("Could not connect. Please try again.");}finally{setBusy(false);}}}><div className="field"><label htmlFor="recovery-email">Email address</label><input id="recovery-email" name="email" type="email" required autoComplete="email"/></div>{error&&<p className="notice error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}<button className="btn btn-pen" disabled={busy}>{busy?"Sending…":"Send reset link"}</button></form><p className="auth-switch"><Link href="/login">Back to sign in</Link></p></section></div>;
}
