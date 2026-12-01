"use client";

import { useState } from "react";

export default function AiExplain({ questionId }: { questionId: string }) {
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
        body: JSON.stringify({ questionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate an explanation.");
      setBody(data.body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      {!body && (
        <button
          onClick={run}
          disabled={busy}
          className="border border-gold/50 px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-gold transition hover:bg-gold hover:text-ink disabled:opacity-60"
        >
          {busy ? "Thinking…" : "Explain with AI"}
        </button>
      )}
      {error && <p className="mt-2 text-xs text-bad">{error}</p>}
      {body && (
        <div className="mt-3 whitespace-pre-wrap border-l-2 border-gold/40 bg-gold/[0.04] px-4 py-3 text-sm leading-[1.7] text-[#3a352a]">
          {body}
        </div>
      )}
    </div>
  );
}
