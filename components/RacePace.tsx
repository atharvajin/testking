"use client";
import { useState } from "react";
import { progressAt, type AttemptRace } from "@/lib/race";

export default function RacePace({ race, elapsedMs, answered }: { race: AttemptRace | null; elapsedMs: number; answered: number }) {
  const [mode, setMode] = useState<"topper" | "personalBest" | "off">(race?.topper ? "topper" : race?.personalBest ? "personalBest" : "off");
  const ghost = mode === "off" ? null : race?.[mode];
  const count = ghost ? progressAt(ghost.points, elapsedMs) : 0;
  const gap = count - answered;
  return <div className="race-pace">
    <label>Race <select aria-label="Race opponent" value={mode} onChange={e => setMode(e.target.value as typeof mode)}>
      <option value="off">Off</option>
      <option value="topper" disabled={!race?.topper}>Recorded topper</option>
      <option value="personalBest" disabled={!race?.personalBest}>My best run</option>
    </select></label>
    {ghost ? <span className="race-counter" title="Answered questions at this elapsed time. Pace is based on saved answers, not question order.">
      <span aria-hidden="true">👻</span> {count} answered · You {answered}
      <b>{gap > 0 ? `${gap} behind` : gap < 0 ? `${-gap} ahead` : "Level"}</b>
    </span> : !race?.topper && !race?.personalBest ? <span className="muted small">A completed recorded run unlocks the ghost.</span> : null}
  </div>;
}
