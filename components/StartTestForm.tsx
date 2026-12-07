"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { getSessionId } from "@/lib/session";
import Captcha from "@/components/Captcha";
function StartButton({ agreed }: { agreed: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-pen" disabled={!agreed || pending}>
      {pending ? "Preparing your paper…" : "I’m ready to begin"}
    </button>
  );
}
export default function StartTestForm({
  action,
  guest = false,
}: {
  action: (sessionId: string,captchaToken:string) => Promise<void>;
  guest?:boolean;
}) {
  const [agreed, setAgreed] = useState(false);
  const [captcha,setCaptcha]=useState("");
  const [captchaReset,setCaptchaReset]=useState(0);
  return (
    <form
      action={async () => {
        try { await action(getSessionId(),captcha); }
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
      <div className="cta-row">
        <StartButton agreed={agreed} />
        <Link className="btn btn-ghost" href="/exams">
          Back to mocks
        </Link>
      </div>
    </form>
  );
}
