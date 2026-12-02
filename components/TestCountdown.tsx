"use client";
import { useEffect, useState } from "react";

const DATES = [
  "2026-12-13T09:00:00+05:30",
  "2026-12-19T09:00:00+05:30",
  "2026-12-26T09:00:00+05:30",
];

export default function TestCountdown({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  if (now === null)
    return (
      <p className="countdown">
        SNAP 2026 test dates: 13, 19 and 26 December.
      </p>
    );
  const next = DATES.map((d) => new Date(d)).find((d) => d.getTime() > now);
  if (!next)
    return <p className="countdown">The SNAP 2026 test dates have passed.</p>;
  const days = Math.ceil((next.getTime() - now) / 86400000);
  const label = next.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
  return (
    <p className="countdown" aria-live="polite">
      <b>{days}</b> day{days === 1 ? "" : "s"} to the next SNAP test ({label})
      {compact ? "" : ". Confirm the exact slot on the official SNAP site."}
    </p>
  );
}
