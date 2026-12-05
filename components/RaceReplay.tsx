"use client";
import { useEffect, useMemo, useState } from "react";
import { biggestPaceLoss, progressAt, type AttemptRace } from "@/lib/race";
import { formatDuration } from "@/lib/analytics";

export default function RaceReplay({ race }: { race: AttemptRace | null }) {
  const [mode, setMode] = useState<"topper" | "personalBest">(race?.topper ? "topper" : "personalBest");
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(30);
  const [stopAt, setStopAt] = useState(race?.durationMs ?? 0);
  const ghost = race?.[mode];
  const loss = useMemo(() => race?.points && ghost ? biggestPaceLoss(race.points,ghost.points,race.durationMs) : null,[race,ghost]);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setCursor(value => Math.min(stopAt, value + 250 * speed)),250);
    return () => clearInterval(timer);
  }, [playing,speed,stopAt]);
  useEffect(() => { if (cursor >= stopAt) setPlaying(false); }, [cursor,stopAt]);
  const yours = race?.points ? progressAt(race.points,cursor) : 0;
  const theirs = ghost ? progressAt(ghost.points,cursor) : 0;
  return <section className="block sheet pad race-replay" aria-labelledby="race-replay-title">
    <h2 id="race-replay-title">Race the topper: your pace replay</h2>
    <p className="muted small">Compare saved-answer pace with the highest-scoring recorded run on the same paper, or your best recorded run. Only genuine submissions count.</p>
    {!race ? <p>Timing comparison is temporarily unavailable.</p> : !race.points ? <p>This attempt has no recorded timeline. New attempts record one automatically; question-time comparisons are shown in your solutions.</p> : !ghost ? <p>No comparable ghost is available yet. Complete a recorded run to race it on your next attempt.</p> : <>
      <div className="race-controls">
        <label>Race against <select value={mode} onChange={e => { setMode(e.target.value as typeof mode); setPlaying(false); setCursor(0); setStopAt(race.durationMs); }}>
          <option value="topper" disabled={!race.topper}>Recorded topper</option>
          <option value="personalBest" disabled={!race.personalBest}>My best run</option>
        </select></label>
        <label>Playback speed <select value={speed} onChange={e => setSpeed(Number(e.target.value))}>{[1,10,30].map(s => <option key={s} value={s}>{s}×</option>)}</select></label>
      </div>
      <div className="race-tracks">
        <label>You: {yours} answered <progress value={yours} max={race.totalQuestions} /></label>
        <label>{mode === "topper" ? "Recorded topper" : "Your best run"}: {theirs} answered <progress value={theirs} max={race.totalQuestions} /></label>
      </div>
      <label className="race-scrubber">Replay time: {formatDuration(cursor / 1000)} / {formatDuration(race.durationMs / 1000)}
        <input aria-label="Replay time" type="range" min={0} max={race.durationMs} step={1000} value={cursor} onChange={e => { setCursor(Number(e.target.value)); setPlaying(false); setStopAt(race.durationMs); }} />
      </label>
      <div className="cta-row">
        <button className="btn btn-quiet btn-sm" onClick={() => { if (cursor >= stopAt) { setCursor(0); setStopAt(race.durationMs); } setPlaying(!playing); }}>{playing ? "Pause replay" : "Play replay"}</button>
        {loss && <button className="btn btn-pen btn-sm" onClick={() => { setCursor(loss.startMs); setStopAt(loss.endMs); setPlaying(true); }}>Replay your biggest pace loss</button>}
      </div>
      {loss ? <p className="notice space-top"><b>{formatDuration(loss.startMs/1000)}–{formatDuration(loss.endMs/1000)}: where you fell behind.</b> Answered-count change: ghost {loss.ghostGain >= 0 ? "+" : ""}{loss.ghostGain}, you {loss.yourGain >= 0 ? "+" : ""}{loss.yourGain}. The gap grew by {loss.lost}.</p> : <p className="notice space-top">No five-minute stretch where this ghost gained on you.</p>}
      <p className="muted small">The replay follows when answers reached the server. Offline saves may appear later. Answered counts measure pace, not correctness.</p>
    </>}
  </section>;
}
