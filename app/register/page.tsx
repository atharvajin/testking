"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const FIELD =
  "mt-2 w-full border-b border-line bg-transparent pb-2 text-[15px] outline-none transition placeholder:text-mist/60 focus:border-gold";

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
      <div className="border border-line bg-panel p-8 sm:p-10">
        <p className="label">TestKing · Account</p>
        <h1 className="mt-3 text-[1.9rem] leading-tight tracking-tight">Create your account</h1>
        <p className="mt-1.5 text-sm text-mist">
          One account, every SNAP mock. No card, no phone OTP.
        </p>
        <form onSubmit={onSubmit} className="mt-8 space-y-6">
          <div>
            <label className="label" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={FIELD}
              placeholder="Your name"
            />
          </div>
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
              placeholder="At least 6 characters"
            />
          </div>
          {error && (
            <p className="border-l-2 border-bad bg-bad/5 px-3 py-2 text-sm text-bad">{error}</p>
          )}
          <button
            disabled={busy}
            className="w-full bg-gold py-3 text-sm font-semibold tracking-wide text-ink transition hover:bg-goldsoft disabled:opacity-60"
          >
            {busy ? "Creating account…" : "Sign up free"}
          </button>
        </form>
        <p className="mt-8 border-t border-line pt-5 text-sm text-mist">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-gold hover:text-goldsoft">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
