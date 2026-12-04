"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function CollegeCompare({
  colleges,
  selectedCollege,
  cutoff,
  gap,
  wrongest,
  attemptId,
  testId,
  unsaved,
}: {
  colleges: { college: string; cutoff: number; percentile_low: number; percentile_high: number }[];
  selectedCollege: string;
  cutoff:
    | { college: string; cutoff: number; percentile_low: number; percentile_high: number }
    | null;
  gap: number | null;
  wrongest: { name: string; wrong: number } | null;
  attemptId: string;
  testId: string;
  unsaved: string | undefined;
}) {
  const router = useRouter();
  const [college, setCollege] = useState(selectedCollege);

  useEffect(() => {
    setCollege(selectedCollege);
  }, [selectedCollege]);

  const base = `/results/${attemptId}` + (unsaved === "1" ? "?unsaved=1" : "");

  const handleChange = (value: string) => {
    setCollege(value);
    const sep = base.includes("?") ? "&" : "?";
    const collegeParam = value ? `college=${encodeURIComponent(value)}` : "";
    router.push(base + sep + collegeParam, { scroll: false });
  };

  return (
    <div className="res-college">
      <h3>Compare with a college</h3>
      <label htmlFor="college-select" className="muted small">
        Cutoff for SNAP 2026
      </label>
      <div className="res-college-row">
        <select
          id="college-select"
          value={college}
          onChange={(e) => handleChange(e.target.value)}
        >
          <option value="">Any college</option>
          {colleges.map((c) => (
            <option key={c.college} value={c.college}>{c.college}</option>
          ))}
        </select>
      </div>
      {cutoff && gap !== null ? (
        <div className={"res-cutoff " + (gap >= 0 ? "above" : "below")}>
          <b>{gap >= 0 ? "+" + gap : gap} marks</b>
          <span>
            vs {cutoff.college} cutoff ({cutoff.cutoff}). Cutoff percentile {cutoff.percentile_low}–{cutoff.percentile_high}.
          </span>
          {gap < 0 && wrongest && (
            <span className="muted small">Biggest gap: {wrongest.name} ({wrongest.wrong} wrong).</span>
          )}
        </div>
      ) : (
        <p className="muted small">Pick a college to see the marks gap.</p>
      )}
      <Link className="inline-link" href={"/leaderboard/" + testId}>
        View this mock's leaderboard
      </Link>
    </div>
  );
}
