export type RacePoint = [elapsedMs: number, answered: number];
export type GhostRun = { points: RacePoint[]; durationMs: number };
export type QuestionTiming = { questionId: string; averageMs: number | null; samples: number };
export type AttemptRace = {
  totalQuestions: number;
  durationMs: number;
  points: RacePoint[] | null;
  topper: GhostRun | null;
  personalBest: GhostRun | null;
  questionTimes: QuestionTiming[];
};

// Points are ordered by elapsed time; the final point wins when saves share a timestamp.
export function progressAt(points: RacePoint[], elapsedMs: number): number {
  let low = 0, high = points.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (points[middle][0] <= elapsedMs) low = middle + 1;
    else high = middle;
  }
  return low ? points[low - 1][1] : 0;
}

export function biggestPaceLoss(yours: RacePoint[], ghost: RacePoint[], durationMs: number) {
  const width = Math.min(300000, durationMs);
  if (width <= 0) return null;
  const candidates = new Set([0, Math.max(0, durationMs - width)]);
  for (const [at] of [...yours, ...ghost]) {
    candidates.add(Math.max(0, Math.min(at, durationMs - width)));
    candidates.add(Math.max(0, Math.min(at - width, durationMs - width)));
  }
  let best: { startMs: number; endMs: number; lost: number; yourGain: number; ghostGain: number } | null = null;
  for (const startMs of [...candidates].sort((a,b) => a-b)) {
    const endMs = startMs + width;
    const yourGain = progressAt(yours,endMs) - progressAt(yours,startMs);
    const ghostGain = progressAt(ghost,endMs) - progressAt(ghost,startMs);
    const lost = ghostGain - yourGain;
    if (lost > 0 && (!best || lost > best.lost)) best = { startMs,endMs,lost,yourGain,ghostGain };
  }
  return best;
}
