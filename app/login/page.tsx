"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const FIELD =
  "mt-2 w-full border-b border-line bg-transparent pb-2 text-[15px] outline-none transition placeholder:text-mist/60 focus:border-gold";

function LoginForm() {
  const supabase = createClient();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={FIELD}
          placeholder="you@example.com"
        />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={FIELD}
          placeholder="••••••••"
        />
      </div>
      {error && <p className="border-l-2 border-bad bg-bad/5 px-3 py-2 text-sm text-bad">{error}</p>}
      <button
        disabled={busy}
        className="w-full bg-gold py-3 text-sm font-semibold tracking-wide text-ink transition hover:bg-goldsoft disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Log in"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="border border-line bg-panel p-8 sm:p-10">
        <p className="label">TestKing · Account</p>
        <h1 className="mt-3 text-[1.9rem] leading-tight tracking-tight">Welcome back</h1>
        <p className="mt-1.5 text-sm text-mist">Log in to resume your SNAP mocks.</p>
        <div className="mt-8">
          <Suspense fallback={<div className="h-64 animate-pulse bg-panel2" />}>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-8 border-t border-line pt-5 text-sm text-mist">
          New here?{" "}
          <Link href="/register" className="font-medium text-gold hover:text-goldsoft">
            Create a free account
          </Link>
        </p>
      </div>
    </div>
  );
}
