import { mockScoreMaximum } from "@/lib/analytics";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import type { MockRank } from "@/lib/types";
import { getDashboardData } from "@/lib/dashboard-data";
import Pagination from "@/components/Pagination";
import { pageCount } from "@/lib/pagination";

export const metadata = { title: "Dashboard" };

function analysisVerdict(acc: number | null): string {
  if (acc === null) return "—";
  if (acc >= 80) return "Excellent";
  if (acc >= 60) return "Good";
  if (acc >= 40) return "Average";
  return "Needs work";
}

export default async function DashboardPage({searchParams}: {searchParams?:Promise<{page?:string}>} = {}) {
  const filters=await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");
  const [history, rankings] = await Promise.all([
    getDashboardData(user.id,filters?.page),
    Promise.resolve(supabase.rpc("get_user_mock_ranks")).catch(() => null),
  ]);
  const {attempts,page,total:historyTotal,overview}=history;
  if(page>pageCount(historyTotal))redirect('/dashboard?page='+pageCount(historyTotal));
  const {completed,best,correct,wrong,total,active}=overview;
  const accPct=correct+wrong?Math.round(correct/(correct+wrong)*100):null;
  const name = (
    (user.user_metadata?.full_name as string | undefined) ||
    user.email ||
    "Student"
  ).split(" ")[0];

  const ranks = !rankings || rankings.error ? [] : (rankings.data as MockRank[] ?? []);
  const rankMap = new Map(ranks.map((r) => [r.attempt_id, r]));

  return (
    <div className="wrap page studio-dashboard">
      <div className="page-head">
        <div>
          <p className="eyebrow">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "Asia/Kolkata",
            })}
          </p>
          <h1>Your practice dashboard</h1>
          <p>
            {name}, pick up a mock, review your marks and work on
            what comes next.
          </p>
        </div>
        <Link className="btn btn-pen" href="/exams">
          Take a mock
        </Link>
      </div>
      <div className="stats">
        {[
          [completed, "Tests completed"],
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
              <Link className="btn btn-ghost space-top" href="/exams">
                Start a mock
              </Link>
            </>
          )}
        </section>
        <section className="sheet pad">
          <h2 className="section-title">Make the mistakes useful.</h2>
          <p className="muted">
            {completed
              ? "Your mistake notebook brings together questions you missed in recent completed mocks. Retry them before taking another full paper."
              : "After your first mock, review the questions you missed. Understanding one mistake is worth more than rushing another question."}
          </p>
          <Link
            className="btn btn-ghost space-top"
            href={completed ? "/notebook" : "/exams"}
          >
            {completed
              ? "Open mistake notebook"
              : "Choose your first mock"}
          </Link>
        </section>
      </div>
      <section className="block">
        <h2>Your attempts</h2>
        <p className="lead">
          Every attempt is kept, so a retake never replaces your previous
          result. Rankings use each student’s latest submission on that mock.
          Equal scores share a rank.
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
                    mockScoreMaximum(a);
                  const acc =
                    a.status === "submitted" && count
                      ? Math.round(((a.correct_count ?? 0) / count) * 100)
                      : null;
                  const standing = rankMap.get(a.id);
                  return (
                    <tr key={a.id}>
                      <td data-label="Test">
                        <b>{a.tests?.name || "Practice mock"}</b>
                      </td>
                      <td data-label="Score" className="r">
                        {a.status === "submitted" ? (
                          Number(a.score) + " / " + max
                        ) : (
                          <span className="status progress">In progress</span>
                        )}
                      </td>
                      <td data-label="Ranking" className="r">
                        {a.status === "submitted" && standing ? (
                          <Link
                            className="rank-link"
                            href={"/leaderboard/" + a.test_id}
                          >
                            #{standing.rank} / {standing.participants}
                          </Link>
                        ) : (
                          <span className="status progress">—</span>
                        )}
                      </td>
                      <td data-label="Accuracy" className="r hide-sm">
                        {a.status === "submitted"
                          ? (acc ?? 0) + "%"
                          : "—"}
                      </td>
                      <td data-label="Taken" className="r hide-sm">
                        {new Date(a.started_at).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Kolkata",
                        })}
                      </td>
                      <td data-label="Analysis" className="r hide-sm">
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
                      <td data-label="Action" className="r">
                        <div className="act-row">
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
                        </div>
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
            <Link className="btn btn-pen" href="/exams">
              Start your first mock
            </Link>
          </div>
        )}
        <Pagination page={page} total={historyTotal} path="/dashboard" label="attempts"/>
      </section>
    </div>
  );
}
