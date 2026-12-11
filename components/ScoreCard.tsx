export type SectionScore = {
  id: string;
  name: string;
  total: number;
  correct: number;
  wrong: number;
  score: number;
};
export function ScoreRing({ score, max }: { score: number; max: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (score / max) * 100)) : 0;
  return (
    <div
      className="score-ring"
      role="img"
      aria-label={"Score " + score + " out of " + max}
    >
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle className="track" cx="64" cy="64" r="54" />
        <circle
          className="value"
          cx="64"
          cy="64"
          r="54"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - pct}
        />
      </svg>
      <div>
        <span className="big">{score}</span>
        <span className="of">out of {max}</span>
      </div>
    </div>
  );
}
export default function ScoreCard({
  score,
  correct,
  wrong,
  skipped,
  sections,
  correctMark = 1,
  sample = false,
  maxScore,
}: {
  score: number;
  correct: number;
  wrong: number;
  skipped: number;
  sections: SectionScore[];
  correctMark?: number;
  sample?: boolean;
  maxScore?: number;
}) {
  const total = correct + wrong + skipped;
  const accuracy =
    correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : 0;
  return (
    <section
      className="sheet scorecard"
      aria-label={sample ? "Sample score" : "Your score"}
    >
      <div className="score-top">
        <ScoreRing score={score} max={maxScore ?? total * correctMark} />
        {sample ? (
          <div>
            <span className="chip">Sample result</span>
            <p
              className="muted small"
              style={{ marginTop: 8, maxWidth: "30ch" }}
            >
              {correct} right, {wrong} wrong and {skipped} left. An example of
              your result sheet.
            </p>
          </div>
        ) : (
          <dl className="score-facts">
            {[
              [correct, "Right"],
              [wrong, "Wrong"],
              [skipped, "Left"],
              [accuracy + "%", "Accuracy"],
              [correct + wrong + "/" + total, "Attempted"],
              [total, "Questions"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className="examiner">
        <table>
          <caption>Marks awarded</caption>
          <thead>
            <tr>
              <th scope="col">Section</th>
              <th scope="col">Max</th>
              <th scope="col">Right</th>
              <th scope="col">Wrong</th>
              <th scope="col">Left</th>
              <th scope="col">Marks</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.total * correctMark}</td>
                <td>{s.correct}</td>
                <td>{s.wrong}</td>
                <td>{s.total - s.correct - s.wrong}</td>
                <td className="awarded">{s.score}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td>{maxScore ?? total * correctMark}</td>
              <td>{correct}</td>
              <td>{wrong}</td>
              <td>{skipped}</td>
              <td className="awarded">{score}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {!sample && (
        <p className="pctl muted small">
          Practice score. Rank and percentile come from the latest submission of
          every student on this mock, and are an estimate, not an admission
          prediction.
        </p>
      )}
    </section>
  );
}
