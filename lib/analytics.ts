export function targetSeconds(totalSeconds: number, questions: number): number {
  return questions > 0 ? totalSeconds / questions : 0;
}

// Skipping a wrong answer removes its penalty; the delta is the marks gained.
export function whatIfSkipWrong(
  score: number,
  wrong: number,
  wrongMark: number,
): { score: number; delta: number } {
  const delta = -wrong * wrongMark;
  return { score: score + delta, delta };
}

export function marksPerMinute(score: number, seconds: number): number {
  return seconds > 0 ? score / (seconds / 60) : 0;
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}

export type TimedItem = { number: number; seconds: number; outcome: "correct" | "wrong" | "skipped" };

export function timeSinks(items: TimedItem[], limit = 3): TimedItem[] {
  return items
    .filter((i) => i.seconds > 0)
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, limit);
}
