"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { registerForMock } from "@/lib/guest-actions";
import Captcha from "@/components/Captcha";

export default function GuestClaim({ attemptId, next }: { attemptId?: string; next: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [captcha,setCaptcha]=useState(""),[captchaReset,setCaptchaReset]=useState(0);
  const [terms,setTerms]=useState(false);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  const title = attemptId ? "Create an account to see your result" : "Create an account to unlock this mock";
  return <div className="wrap page guest-gate">
    <h1>{title}</h1>
    <p>{attemptId ? "Your answers have been submitted and saved." : "Try Mock 1 as a guest. A free account unlocks every mock and result."}</p>
    <dialog ref={dialog} className="modal guest-signup-modal" aria-labelledby="guest-signup-title"
      onCancel={e => { e.preventDefault(); router.push("/exams"); }}>
      <h2 id="guest-signup-title">{mode === "signin" ? "Sign in to continue" : title}</h2>
      <p className="muted small">{attemptId ? "Your submitted answers are safe. Sign up or sign in to view your score, analysis and solutions." : "Only Mock 1 is available to guests. Create your free account to take all mocks and view results."}</p>
      <form className="auth-form" onSubmit={async e => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true); setError(undefined); setMessage(undefined);
        try {
          const result = await registerForMock({ email: String(form.get("email") ?? ""), password: String(form.get("password") ?? ""), name: String(form.get("name") ?? ""), mode, next, attemptId,captchaToken:captcha,termsAccepted:terms });
          if (!result.ok) { setError(result.error); setMessage(result.message); return; }
          router.replace(result.next ?? next); router.refresh();
        } catch { setError("Could not connect. Please try again. Your submitted answers are saved."); }
        finally { setBusy(false);setCaptcha("");setCaptchaReset(n=>n+1); }
      }}>
        {mode === "signup" && <div className="field"><label htmlFor="guest-name">Your name</label><input id="guest-name" name="name" required maxLength={120} autoComplete="name" /></div>}
        <div className="field"><label htmlFor="guest-email">Email address</label><input id="guest-email" name="email" type="email" required autoComplete="email" /></div>
        <div className="field"><label htmlFor="guest-password">{mode === "signup" ? "Choose a password" : "Password"}</label><input id="guest-password" name="password" type="password" required minLength={mode === "signup" ? 8 : 1} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></div>
        <Captcha key={captchaReset} onToken={setCaptcha}/>
        {mode === "signup" && <label className="small muted" style={{display:"flex",gap:8,alignItems:"flex-start"}}><input type="checkbox" checked={terms} onChange={(e)=>setTerms(e.target.checked)} required style={{marginTop:3}}/><span>I agree to the <Link className="inline-link" href="/terms">Terms</Link> and <Link className="inline-link" href="/privacy">Privacy Policy</Link>.</span></label>}
        {error && <p className="notice error" role="alert">{error}</p>}
        {message && <p className="notice" role="status">{message}</p>}
        <button className="btn btn-pen" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create free account" : "Sign in"}</button>
      </form>
      <div className="row">
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(undefined); setMessage(undefined); }}>{mode === "signup" ? "Already have an account? Sign in" : "Create a new account"}</button>
        <Link className="btn btn-ghost" href="/exams">Back to mocks</Link>
      </div>
    </dialog>
  </div>;
}
