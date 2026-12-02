import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Leaderboard - TestKing" };

export default async function LeaderboardPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: test, error: testError } = await supabase
    .from("tests")
    .select("*")
    .eq("id", testId)
    .maybeSingle();
  if (testError || !test) notFound();

  let examName = "";
  if (test.exam_id) {
    const { data: exam } = await supabase
      .from("exams")
      .select("name")
      .eq("id", test.exam_id)
      .maybeSingle();
    examName = exam?.name || "";
  }

  const { data: attempts, error } = await supabase
    .from("attempts")
    .select("*, profiles(email, full_name)")
    .eq("test_id", testId)
    .eq("status", "submitted")
    .order("score", { ascending: false })
    .order("submitted_at", { ascending: true });

  if (error) notFound();

  const rows = (attempts ?? []).map((a, i) => {
    const count = (a.correct_count ?? 0) + (a.wrong_count ?? 0);
    const acc = count ? Math.round(((a.correct_count ?? 0) / count) * 100) : 0;
    const profile = (a as any).profiles ?? {};
    const name = profile.full_name || profile.email || "Student";
    return {
      rank: i + 1,
      name,
      email: profile.email || "",
      score: Number(a.score ?? 0),
      acc,
      submittedAt: a.submitted_at,
      isMe: user ? a.user_id === user.id : false,
    };
  });

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <Link href="/exams/" className="small">
            All exams
          </Link>
          <h1 className="space-top">Leaderboard</h1>
          <p className="lead">
            All submitted attempts for <b>{examName || test.name}</b>.
          </p>
        </div>
      </div>
      <div className="table-wrap">
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Name</th>
              <th className="r">Score</th>
              <th className="r">Accuracy</th>
              <th className="r">Submitted</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr
                  key={r.email + "|" + r.submittedAt}
                  className={r.isMe ? "leaderboard-me" : undefined}
                >
                  <td>
                    <span className="leaderboard-rank">#{r.rank}</span>
                  </td>
                  <td>
                    <span className="leaderboard-name">{r.name}</span>{" "}
                    <span className="muted small">({r.email})</span>
                  </td>
                  <td className="r leaderboard-score">{r.score}</td>
                  <td className="r">{r.acc}%</td>
                  <td className="r">
                    {new Date(r.submittedAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      timeZone: "Asia/Kolkata",
                    })}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={5}
                  className="muted"
                  style={{ textAlign: "center", padding: 32 }}
                >
                  No submitted attempts yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="nudge space-top">
        <div>
          <b>Your rank:</b>{" "}
          {rows.find((r) => r.isMe)?.rank ?? "—"}{" "}
          {rows.length && !rows.find((r) => r.isMe)
            ? " (take the mock to appear here)"
            : ""}
        </div>
        <Link className="btn btn-pen" href={"/exams/" + test.slug}>
          Back to papers
        </Link>
      </div>
    </div>
  );
}
