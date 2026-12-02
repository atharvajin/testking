import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAttemptsForUser, getExams, getTestsForExam } from "@/lib/queries";
import TestTable from "@/components/TestTable";

export const metadata = { title: "Dashboard" };
export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const exams = await getExams();
  const [groups, attempts] = await Promise.all([
    Promise.all(
      exams
        .filter((e) => e.status === "live")
        .map((e) => getTestsForExam(e.id)),
    ),
    getAttemptsForUser(),
  ]);
  const tests = groups.flat();
  const completed = attempts.filter((a) => a.status === "submitted");
  const active = attempts.find((a) => a.status === "in_progress");
  const correct = completed.reduce((n, a) => n + (a.correct_count ?? 0), 0);
  const wrong = completed.reduce((n, a) => n + (a.wrong_count ?? 0), 0);
  const total = completed.reduce(
    (n, a) =>
      n +
      (a.total_questions ??
        tests.find((t) => t.id === a.test_id)?.total_questions ??
        60),
    0,
  );
  const accuracy =
    correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : null;
  const best = completed.length
    ? Math.max(...completed.map((a) => Number(a.score)))
    : null;
  const name = (
    (user.user_metadata?.full_name as string | undefined) ||
    user.email ||
    "Student"
  ).split(" ")[0];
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
          [accuracy === null ? "—" : accuracy + "%", "Overall accuracy"],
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
              <Link className="btn btn-ghost space-top" href="/guide">
                Read the practice guide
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
        <h2>Your practice papers</h2>
        <p className="lead">
          Your best score and latest progress for each paper.
        </p>
        <TestTable tests={tests} attempts={attempts} />
      </section>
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
                  <th className="r">Accuracy</th>
                  <th className="r">Taken</th>
                  <th>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => {
                  const count = (a.correct_count ?? 0) + (a.wrong_count ?? 0);
                  const max =
                    (a.total_questions ??
                      tests.find((t) => t.id === a.test_id)?.total_questions ??
                      60) * Number(a.correct_mark ?? 1);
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
                      <td className="r hide-sm">
                        {a.status === "submitted"
                          ? (count
                              ? Math.round(
                                  ((a.correct_count ?? 0) / count) * 100,
                                )
                              : 0) + "%"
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
