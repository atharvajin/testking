"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { claimAttempt } from "@/lib/actions";

export default function GuestClaim({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <section className="sheet pad claim-card" aria-labelledby="claim-title">
      <span className="chip">Guest attempt</span>
      <h2 id="claim-title" className="section-title">
        Save this result before you close the tab.
      </h2>
      <p className="muted small">
        Create a free account and this attempt moves with you: the score, the
        time map and every solution. No card, no ads.
      </p>
      <form
        className="auth-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const result = await claimAttempt(attemptId, email, password);
          if (!result.ok) {
            setError(result.error ?? "Could not save the attempt.");
            setBusy(false);
            return;
          }
          router.refresh();
        }}
      >
        <div className="field">
          <label htmlFor="claim-email">Email address</label>
          <input
            id="claim-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div className="field">
          <label htmlFor="claim-password">Choose a password</label>
          <input
            id="claim-password"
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
        <button className="btn btn-pen" disabled={busy}>
          {busy ? "Saving…" : "Save my result"}
        </button>
      </form>
    </section>
  );
}
