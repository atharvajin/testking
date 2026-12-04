"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AdminActionResult } from "@/lib/admin-types";

export function AdminActionButton({ action, label, pendingLabel }: {
  action: () => Promise<AdminActionResult>; label: string; pendingLabel: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return <>
    <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => startTransition(async () => {
      setError(null);
      try {
        const result = await action();
        if (!result.ok) setError(result.error || "Could not complete the action.");
        else router.refresh();
      } catch { setError("Could not connect. Please try again."); }
    })}>{pending ? pendingLabel : label}</button>
    {error && <p className="notice error small space-top" role="alert">{error}</p>}
  </>;
}
