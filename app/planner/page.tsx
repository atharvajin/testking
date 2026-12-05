import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { getAttemptsForUser } from "@/lib/queries";
import { getUserIncorrectQuestions } from "@/lib/actions";
import { formatDuration } from "@/lib/analytics";
import TestCountdown from "@/components/TestCountdown";
// The planner reads the signed-in user's cookies and private practice history.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "SNAP 2026 planner",
  description:
    "Plan three SNAP 2026 attempts across 13, 19 and 26 December with mocks, sprints and review between test dates.",
};

const DATES = [
  {
    id: "dec-13",
    date: "13 December",
    label: "First attempt",
    slotHint: "Morning or afternoon — confirm slot on official SNAP site.",
  },
  {
    id: "dec-19",
    date: "19 December",
    label: "Second attempt",
    slotHint: "Aim to beat your first-attempt marks per minute.",
  },
  {
    id: "dec-26",
    date: "26 December",
    label: "Third attempt",
    slotHint: "Final paper — then stop adding new material.",
  },
];

const CHECKLIST_ITEMS = [
  "Take one full mock under the 60-minute clock",
  "Review every wrong and slow answer",
  "Practise your weakest section",
  "Keep the day before light — sleep beats one more paper",
];

function mapAttemptToDate(attempts: UserAttempt[], dateId: string) {
  const dateMap: Record<string, string> = {
    "dec-13": "2026-12-13",
    "dec-19": "2026-12-19",
    "dec-26": "2026-12-26",
  };
  const target = dateMap[dateId];
  if (!target) return null;
  const dayStart = new Date(`${target}T00:00:00+05:30`);
  const dayEnd = new Date(`${target}T23:59:59+05:30`);
  return attempts.find((a) => {
    const d = new Date(a.started_at);
    return d >= dayStart && d <= dayEnd && a.status === "submitted";
  });
}

type UserAttempt = Awaited<ReturnType<typeof getAttemptsForUser>>[number];

export default async function PlannerPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login?next=/planner");

  const [attempts, mistakesResult] = await Promise.all([
    getAttemptsForUser(),
    getUserIncorrectQuestions(),
  ]);

  const completed = attempts.filter((a) => a.status === "submitted");
  const latest = completed[0];
  const mistakeCount = mistakesResult.ok ? (mistakesResult.questions ?? []).length : 0;
  const completedCount = completed.length;

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <span className="chip">Best of three</span>
          <h1 className="space-top">Plan your SNAP 2026 attempts.</h1>
          <p>
            SNAP 2026 runs on 13, 19 and 26 December. You may sit up to three
            times and your best score counts, so each attempt needs a job — not
            just another paper.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/exams/snap">
          Choose a mock
        </Link>
      </div>
      <TestCountdown />

      {/* Progress strip */}
      <section className="block">
        <div className="progress-strip">
          <span className="progress-label">Attempts completed</span>
          <div className="progress-track">
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`progress-step ${n <= completedCount ? "done" : ""}`}
              >
                {n}
              </span>
            ))}
          </div>
          <span className="progress-note">
            {completedCount === 0
              ? "No attempts yet — start with Mock 1."
              : `Best of ${completedCount} attempt${completedCount === 1 ? "" : "s"}: ${
                  completed.reduce((b, a) => Math.max(b, Number(a.score ?? 0)), 0)
                } marks`}
          </span>
        </div>
      </section>

      {/* Date cards */}
      <div className="planner-grid">
        {DATES.map((d, i) => {
          const attempt = mapAttemptToDate(completed, d.id);
          const isPast = new Date(`2026-12-${Number(d.id.slice(-2))}`) < new Date();
          return (
            <section key={d.id} className={`planner-card ${attempt ? "attempted" : "pending"}`}>
              <div className="card-head">
                <span className="muted small">{d.label}</span>
                <span className="date-chip">{attempt ? "done" : "upcoming"}</span>
              </div>
              <h2 className="section-title">{d.date}</h2>
              <p className="muted small slot-hint">{d.slotHint}</p>

              {attempt ? (
                <div className="attempt-summary">
                  <div className="stat">
                    <b>{Number(attempt.score)} / {attempt.total_questions}</b>
                    <span>Score</span>
                  </div>
                  <div className="stat">
                    <b>
                      {(attempt.correct_count ?? 0) + "/" + ((attempt.correct_count ?? 0) + (attempt.wrong_count ?? 0))}
                    </b>
                    <span>Right / Wrong</span>
                  </div>
                  <div className="stat">
                    <b>
                      {attempt.total_questions
                        ? Math.round(
                            ((attempt.correct_count ?? 0) /
                              ((attempt.correct_count ?? 0) + (attempt.wrong_count ?? 0))) *
                              100,
                          ) + "%"
                        : "—"}
                    </b>
                    <span>Accuracy</span>
                  </div>
                  <div className="stat">
                    <b>{formatDuration(
                      (Number(attempt.deadline_at) - Number(attempt.started_at)) / 1000,
                    )}</b>
                    <span>Time taken</span>
                  </div>
                </div>
              ) : (
                <p className="muted small">No attempt on this date yet.</p>
              )}

              <div className="checklist">
                <h3 className="checklist-title">Ready for the day?</h3>
                <ul className="checklist-list">
                  {CHECKLIST_ITEMS.map((text, j) => (
                    <li key={j} className="checklist-item">
                      <label>
                        <input
                          type="checkbox"
                          defaultChecked={false}
                          aria-label={text}
                        />
                        <span>{text}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="card-actions">
                {attempt ? (
                  <>
                    <Link className="btn btn-quiet btn-sm" href={`/results/${attempt.id}`}>
                      Review this attempt
                    </Link>
                    <Link className="btn btn-ghost btn-sm" href={`/analysis/${attempt.id}`}>
                      Analyze
                    </Link>
                  </>
                ) : (
                  <>
                    <Link className="btn btn-pen btn-sm" href="/exams/snap">
                      Take a mock
                    </Link>
                  </>
                )}
                {mistakeCount > 0 && !attempt && (
                  <Link className="btn btn-ghost btn-sm" href="/personalized-mock/create">
                    Practise mistakes ({mistakeCount})
                  </Link>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Next best action */}
      <section className="block">
        <div className="next-action">
          <h2>What to do next</h2>
          {latest ? (
            <div className="next-action-body">
              <p>
                Your latest score was{" "}
                <b>{Number(latest.score)} / {latest.total_questions}</b>.{" "}
                {latest.wrong_count && latest.wrong_count > 0 ? (
                  <>
                    Focus on your <b>{latest.wrong_count} wrong answer{
                      latest.wrong_count === 1 ? "" : "s"
                    }</b> first — review them in your mistake notebook before the next date.
                  </>
                ) : (
                  "No penalty marks. Keep the same approach for the next paper."
                )}
              </p>
              <div className="next-action-links">
                <Link className="btn btn-pen" href="/notebook">
                  Open mistake notebook
                </Link>
                {mistakeCount > 0 && (
                  <Link className="btn btn-ghost" href="/personalized-mock/create">
                    Build a mock from your mistakes
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="next-action-body empty">
              <p>You haven't taken a mock yet. Start with SNAP Mock 1 to set your baseline.</p>
              <Link className="btn btn-pen" href="/exams/snap">
                Take Mock 1
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Slot analysis */}
      <section className="block" id="slot-analysis">
        <h2>Slot analysis</h2>
        <p className="lead">
          After each test date we publish a slot-by-slot read: which sections ran
          long, which question types repeated, and what the recreated
          memory-based questions looked like. This is a practice aid, not an
          official paper.
        </p>
        <div className="table-wrap">
          <table className="data stack">
            <thead>
              <tr>
                <th scope="col">Test date</th>
                <th scope="col">Slots</th>
                <th scope="col">Analysis</th>
              </tr>
            </thead>
            <tbody>
              {DATES.map((d) => (
                <tr key={d.id}>
                  <td>{d.date}</td>
                  <td>Morning and afternoon</td>
                  <td>
                    <span className="status soon">
                      Within 24 hours of the test
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small space-top">
          Difficulty labels come from candidate reports, so treat them as a
          guide. Nothing here is an official SNAP paper or a prediction of your
          score.
        </p>
      </section>
    </div>
  );
}
