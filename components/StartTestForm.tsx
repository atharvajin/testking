"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { getSessionId } from "@/lib/session";
import Captcha from "@/components/Captcha";
function StartButton({ agreed, waitingForCaptcha }: { agreed: boolean; waitingForCaptcha: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-pen" disabled={!agreed || waitingForCaptcha || pending}>
      {pending ? "Preparing your paper…" : waitingForCaptcha ? "Waiting for verification…" : "I’m ready to begin"}
    </button>
  );
}
export default function StartTestForm({
  action,
  guest = false,
}: {
  action: (sessionId: string, captchaToken: string) => Promise<{ error: string }>;
  guest?:boolean;
}) {
  const [agreed, setAgreed] = useState(false);
  const [captcha,setCaptcha]=useState("");
  const [captchaReset,setCaptchaReset]=useState(0);
  const [error, setError] = useState("");
  const waitingForCaptcha = guest && !captcha;
  return (
    <form
      action={async () => {
        if (!agreed || waitingForCaptcha) return;
        setError("");
        try {
          const result = await action(getSessionId(), captcha);
          setError(result.error);
        }
        finally { setCaptcha(""); setCaptchaReset(value=>value+1); }
      }}
    >
      <label className="check">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
        />
        I have read the instructions.
      </label>
      {guest&&<Captcha key={captchaReset} onToken={setCaptcha}/>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="cta-row">
        <StartButton agreed={agreed} waitingForCaptcha={waitingForCaptcha} />
        <Link className="btn btn-ghost" href="/exams">
          Back to mocks
        </Link>
      </div>
    </form>
  );
}
