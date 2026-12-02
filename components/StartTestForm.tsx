"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { getSessionId } from "@/lib/session";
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
  action: (difficulty: string, sessionId: string) => Promise<void>;
}) {
  const [agreed, setAgreed] = useState(false);
  const [difficulty, setDifficulty] = useState("medium");
  const sessionId = getSessionId();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        action(difficulty, sessionId);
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
      <div className="difficulty-select">
        <label className="difficulty-label">Difficulty level</label>
        <div className="difficulty-options">
          {["easy", "medium", "hard"].map((d) => (
            <label
              key={d}
              className={`difficulty-option ${d === difficulty ? "selected" : ""}`}
            >
              <input
                type="radio"
                name="difficulty"
                value={d}
                checked={d === difficulty}
                onChange={(e) => setDifficulty(d)}
              />
              <span>{d.charAt(0).toUpperCase() + d.slice(1)}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="cta-row">
        <StartButton agreed={agreed} />
        <Link className="btn btn-ghost" href="/exams/snap">
          Back to mocks
        </Link>
      </div>
    </form>
  );
}