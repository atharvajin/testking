"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {createAccount} from "@/lib/auth-actions";
import Captcha from "@/components/Captcha";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [captcha,setCaptcha]=useState(""),[captchaReset,setCaptchaReset]=useState(0);
  const [terms,setTerms]=useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result=await createAccount(name,email,password,captcha,terms);
      if(!result.ok){if("error" in result)setError(result.error||null);if("message" in result)setMessage(result.message||null);return;}
      router.push(result.next);router.refresh();
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);setCaptcha("");setCaptchaReset(n=>n+1);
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
          <label className="small muted" style={{display:"flex",gap:8,alignItems:"flex-start"}}>
            <input type="checkbox" checked={terms} onChange={(e)=>setTerms(e.target.checked)} required style={{marginTop:3}} />
            <span>I agree to the <Link className="inline-link" href="/terms">Terms</Link> and <Link className="inline-link" href="/privacy">Privacy Policy</Link>.</span>
          </label>
          {message && (
            <p className="notice success" role="status">
              {message}
            </p>
          )}
          <button className="btn btn-pen" disabled={busy}>
            {busy ? "Creating account…" : "Create free account"}
          </button>
        </form>
        <Captcha key={captchaReset} onToken={setCaptcha}/>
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
