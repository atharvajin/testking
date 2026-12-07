"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {sendPasswordRecovery} from "@/lib/auth-actions";
import Captcha from "@/components/Captcha";
export default function ForgotPasswordPage(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [captcha,setCaptcha]=useState(""),[reset,setReset]=useState(0);
 useEffect(()=>{if(new URL(window.location.href).searchParams.get("expired")==="1")setError("This recovery link has expired or was already used. Request a fresh link.");},[]);
 return <div className="auth-page"><section className="sheet auth-card"><h1>Reset your password.</h1><p className="muted">Enter your email to request a secure reset link.</p><form className="auth-form" onSubmit={async event=>{event.preventDefault();const email=new FormData(event.currentTarget).get("email");setBusy(true);setError("");setMessage("");try{const result=await sendPasswordRecovery(email,captcha);if(!result.ok)setError(result.error||"Could not request a reset link.");else setMessage(result.message||"");}catch{setError("Could not connect. Please try again.");}finally{setBusy(false);setCaptcha("");setReset(n=>n+1);}}}><div className="field"><label htmlFor="recovery-email">Email address</label><input id="recovery-email" name="email" type="email" required autoComplete="email" maxLength={254}/></div><Captcha key={reset} onToken={setCaptcha}/>{error&&<p className="notice error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}<button className="btn btn-pen" disabled={busy}>{busy?"Sending…":"Send reset link"}</button></form><p className="auth-switch"><Link href="/login">Back to sign in</Link></p></section></div>;
}
