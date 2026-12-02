"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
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
}: {
  action: () => Promise<void>;
}) {
  const [agreed, setAgreed] = useState(false);
  return (
    <form action={action}>
      <label className="check">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
        />
        I have read the instructions.
      </label>
      <div className="cta-row">
        <StartButton agreed={agreed} />
        <Link className="btn btn-ghost" href="/exams/snap">
          Back to mocks
        </Link>
      </div>
    </form>
  );
}
