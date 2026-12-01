"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const supabase = createClient();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } },
    });

    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }

    // Auto-confirm is enabled, so sign in straight away.
    const signIn = await supabase.auth.signInWithPassword({ email, password });
    if (signIn.error) {
      setError("Account created. Please log in.");
      setBusy(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-line bg-panel p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Create your free account</h1>
        <p className="mt-1 text-sm text-mist">
          One account, every SNAP mock. No card, no phone OTP.
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-sm text-mist" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-panel2 px-3 py-2.5 outline-none focus:border-gold/70"
              placeholder="Your name"
            />
          </div>
          <div>
            <label className="text-sm text-mist" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-panel2 px-3 py-2.5 outline-none focus:border-gold/70"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="text-sm text-mist" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-panel2 px-3 py-2.5 outline-none focus:border-gold/70"
              placeholder="At least 6 characters"
            />
          </div>
          {error && <p className="rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>}
          <button
            disabled={busy}
            className="w-full rounded-lg bg-gold py-2.5 font-semibold text-ink transition hover:bg-goldsoft disabled:opacity-60"
          >
            {busy ? "Creating account…" : "Sign up free"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-mist">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-gold hover:text-goldsoft">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
