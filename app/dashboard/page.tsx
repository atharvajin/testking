import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAttemptsForUser } from "@/lib/queries";

export const metadata = { title: "Dashboard" };

function analysisVerdict(acc: number | null): string {
  if (acc === null) return "—";
  if (acc >= 80) return "Excellent";
  if (acc >= 60) return "Good";
  if (acc >= 40) return "Average";
  return "Needs work";
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const attempts = await getAttemptsForUser();
  const completed = attempts.filter((a) => a.status === "submitted");
  const active = attempts.find((a) => a.status === "in_progress");
  const correct = completed.reduce((n, a) => n + (a.correct_count ?? 0), 0);
  const wrong = completed.reduce((n, a) => n + (a.wrong_count ?? 0), 0);
  const total = completed.reduce(
    (n, a) => n + (a.total_questions ?? 60),
    0,
  );
  const accPct =
    correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : null;
  const best = completed.length
    ? Math.max(...completed.map((a) => Number(a.score)))
    : null;
  const name = (
    (user.user_metadata?.full_name as string | undefined) ||
    user.email ||
    "Student"
  ).split(" ")[0];

  // Per-mock rank: rank among ALL submitted attempts for that test
  // But only show the most recent attempt per user per test
  const allSubmitted = await supabase
    .from("attempts")
    .select("id, user_id, test_id, score, submitted_at")
    .eq("status", "submitted");
  const allSubmittedAttempts = allSubmitted.data ?? [];
  
  // Keep only the most recent attempt per user per test
  const userBestAttemptPerTest = new Map<string, any>();
  for (const a of allSubmittedAttempts) {
    const key = `${a.user_id}:${a.test_id}`;
    const existing = userBestAttemptPerTest.get(key);
    if (!existing || new Date(a.submitted_at) > new Date(existing.submitted_at)) {
      userBestAttemptPerTest.set(key, a);
    }
  }
  
  // Rank among all most recent attempts per test
  const submittedByTest = new Map<string, { id: string; score: number }[]>();
  for (const a of userBestAttemptPerTest.values()) {
    const arr = submittedByTest.get(a.test_id) ?? [];
    arr.push({ id: a.id, score: Number(a.score ?? 0) });
    submittedByTest.set(a.test_id, arr);
  }
  const rankMap = new Map<string, number>();
  for (const [, arr] of submittedByTest) {
    arr.sort((x, y) => y.score - x.score);
    for (let i = 0; i < arr.length; i++) rankMap.set(arr[i].id, i + 1);
  }

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Hi, {name}.</h1>
          <p>
            Your practice desk. Pick up a mock, review your marks and work on
            what comes next.
          </p>
        </div>
        <Link className="btn btn-pen" href="/exams/snap">
          Take a mock
        </Link>
      </div>
      <div className="stats">
        {[
          [completed.length, "Tests completed"],
          [best ?? "—", "Best mock score"],
          [accPct === null ? "—" : accPct + "%", "Overall accuracy"],
          [
            total ? Math.round(((correct + wrong) / total) * 100) + "%" : "—",
            "Questions attempted",
          ],
        ].map(([value, label]) => (
          <div key={label}>
            <b>{value}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="dash-grid space-top">
        <section className="sheet pad">
          <h2 className="section-title">
            {active ? "Your test is waiting" : "Your next mock"}
          </h2>
          {active ? (
            <>
              <p className="muted">
                {active.tests?.name} has an unfinished attempt.{" "}
                {Date.parse(active.deadline_at) <= Date.now()
                  ? "Time has expired; open it to submit saved answers."
                  : "Resume with your saved answers and remaining time."}
              </p>
              <Link
                className="btn btn-pen space-top"
                href={"/exam/take/" + active.id}
              >
                Resume attempt
              </Link>
            </>
          ) : (
            <>
              <p className="muted">
                Choose a quiet hour. Pick a section order, keep an eye on the
                clock, and leave time to review.
              </p>
              <Link className="btn btn-ghost space-top" href="/exams/snap">
                Start a mock
              </Link>
            </>
          )}
        </section>
        <section className="sheet pad">
          <h2 className="section-title">Make the mistakes useful.</h2>
          <p className="muted">
            {completed.length
              ? "Your mistake notebook brings together questions you missed in recent completed mocks. Retry them before taking another full paper."
              : "After your first mock, review the questions you missed. Understanding one mistake is worth more than rushing another question."}
          </p>
          <Link
            className="btn btn-ghost space-top"
            href={completed.length ? "/notebook" : "/exams/snap"}
          >
            {completed.length
              ? "Open mistake notebook"
              : "Choose your first mock"}
          </Link>
        </section>
      </div>
      <section className="block">
        <h2>Your attempts</h2>
        <p className="lead">
          Every attempt is kept, so a retake never replaces your previous
          result.
        </p>
        {attempts.length ? (
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th>Test</th>
                  <th className="r">Score</th>
                  <th className="r">Ranking</th>
                  <th className="r">Accuracy</th>
                  <th className="r">Taken</th>
                  <th className="r">Analysis</th>
                  <th>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => {
                  const count = (a.correct_count ?? 0) + (a.wrong_count ?? 0);
                  const max =
                    (a.total_questions ?? 60) * Number(a.correct_mark ?? 1);
                  const acc =
                    a.status === "submitted" && count
                      ? Math.round(((a.correct_count ?? 0) / count) * 100)
                      : null;
                  const rank = rankMap.get(a.id);
                  // Only show ranking for the most recent attempt per test
                  const isMostRecent =
                    userBestAttemptPerTest.has(`${a.user_id}:${a.test_id}`) &&
                    userBestAttemptPerTest.get(`${a.user_id}:${a.test_id}`)?.id ===
                      a.id;
                  return (
                    <tr key={a.id}>
                      <td>
                        <b>{a.tests?.name || "Practice mock"}</b>
                      </td>
                      <td className="r">
                        {a.status === "submitted" ? (
                          Number(a.score) + " / " + max
                        ) : (
                          <span className="status progress">In progress</span>
                        )}
                      </td>
                      <td className="r">
                        {a.status === "submitted" && isMostRecent ? (
                          <Link
                            className="rank-link"
                            href={"/leaderboard/" + a.test_id}
                          >
                            #{rank}
                          </Link>
                        ) : (
                          <span className="status progress">—</span>
                        )}
                      </td>
                      <td className="r hide-sm">
                        {a.status === "submitted"
                          ? (acc ?? 0) + "%"
                          : "—"}
                      </td>
                      <td className="r hide-sm">
                        {new Date(a.started_at).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Kolkata",
                        })}
                      </td>
                      <td className="r hide-sm">
                        <span
                          className={
                            "analysis-chip " +
                            (acc === null
                              ? "na"
                              : acc >= 80
                                ? "good"
                                : acc >= 60
                                  ? "ok"
                                  : acc >= 40
                                    ? "warn"
                                    : "bad")
                          }
                        >
                          {analysisVerdict(acc)}
                        </span>
                      </td>
                      <td className="r">
                        <Link
                          className="btn btn-quiet btn-sm"
                          href={
                            a.status === "submitted"
                              ? "/results/" + a.id
                              : "/exam/take/" + a.id
                          }
                        >
                          {a.status === "submitted" ? "Review" : "Resume"}
                        </Link>
                        {a.status === "submitted" && (
                          <Link
                            className="btn btn-ghost btn-sm"
                            href={"/analysis/" + a.id}
                            style={{ marginLeft: 6 }}
                          >
                            Analyze
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <h3>A clean answer sheet.</h3>
            <p>Your results will appear here after you take a mock.</p>
            <Link className="btn btn-pen" href="/exams/snap">
              Start your first mock
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
