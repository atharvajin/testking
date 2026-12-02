"use client";
import { useState } from "react";
export default function AiExplain({
  attemptId,
  questionId,
}: {
  attemptId: string;
  questionId: string;
}) {
  const [body, setBody] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ attemptId, questionId }),
        signal: AbortSignal.timeout(55000),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Could not generate an explanation.");
      setBody(data.body);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Something went wrong. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ai-explanation">
      {!body && (
        <button className="btn btn-quiet btn-sm" onClick={run} disabled={busy}>
          {busy ? "Thinking…" : "Explain with AI"}
        </button>
      )}
      {busy && (
        <span role="status" className="sr-only">
          Generating an explanation
        </span>
      )}
      {error && (
        <p className="notice error space-top" role="alert">
          {error}
        </p>
      )}
      {body && (
        <div className="verdict">
          <strong>Another way to understand it</strong>
          <p>{body}</p>
        </div>
      )}
    </div>
  );
}
