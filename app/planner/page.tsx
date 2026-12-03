import Link from "next/link";
import TestCountdown from "@/components/TestCountdown";

// Cache planner page for 1 hour (static at build time, revalidate hourly)
export const dynamic = "force-static";
export const revalidate = 3600;

export const metadata = {
  title: "SNAP 2026 planner",
  description:
    "Plan three SNAP 2026 attempts across 13, 19 and 26 December with mocks, sprints and review between test dates.",
};

const dates = [
  {
    date: "13 December",
    label: "First attempt",
    plan: [
      "Take one full mock under the 60-minute clock.",
      "Review every wrong and slow answer the same evening.",
      "Run the two weakest section sprints the next morning.",
    ],
  },
  {
    date: "19 December",
    label: "Second attempt",
    plan: [
      "Take the next full mock at the same start time as your slot.",
      "Compare marks per minute with attempt one, not just the score.",
      "Clear the mistake notebook before the third paper.",
    ],
  },
  {
    date: "26 December",
    label: "Third attempt",
    plan: [
      "One final full mock, then stop adding new material.",
      "Re-read your fastest-method notes and the guessing rule.",
      "Keep the last 48 hours light: sleep beats one more paper.",
    ],
  },
];

export default function PlannerPage() {
  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <span className="chip">Best of three</span>
          <h1 className="space-top">Plan the three SNAP attempts.</h1>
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
      <div className="planner-grid">
        {dates.map((d, i) => (
          <section className="sheet pad" key={d.date}>
            <p className="muted small">{d.label}</p>
            <h2 className="section-title">{d.date}</h2>
            <ol className="plan-list">
              {d.plan.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <Link className="btn btn-ghost btn-sm space-top" href="/exams/snap">
              {i === 0 ? "Start the first mock" : "Open the mock series"}
            </Link>
          </section>
        ))}
      </div>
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
              {dates.map((d) => (
                <tr key={d.date}>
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
      <div className="nudge">
        <div>
          <b>One plan, three dates.</b>
          <p className="muted small">
            Take a mock, review it, then wait for the next date. Cramming three
            papers into one week rarely moves the score.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/incorrect-questions">
          Review incorrect questions
        </Link>
      </div>
    </div>
  );
}
