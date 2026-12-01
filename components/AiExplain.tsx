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
          className="rounded-lg border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-medium text-goldsoft transition hover:bg-gold/20 disabled:opacity-60"
        >
          {busy ? "Thinking…" : "Explain with AI"}
        </button>
      )}
      {error && <p className="mt-2 text-xs text-bad">{error}</p>}
      {body && (
        <div className="mt-2 rounded-lg border border-gold/25 bg-gold/5 px-4 py-3 text-sm leading-relaxed text-[#dfe5f0] whitespace-pre-wrap">
          {body}
        </div>
      )}
    </div>
  );
}
