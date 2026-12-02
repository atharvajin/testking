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

  // Get ALL submitted attempts for this test, ordered by score desc
  const { data: allAttempts, error } = await supabase
    .from("attempts")
    .select("id, user_id, score, correct_count, wrong_count, submitted_at")
    .eq("test_id", testId)
    .eq("status", "submitted")
    .order("score", { ascending: false })
    .order("submitted_at", { ascending: true });

  if (error) notFound();

  // Fetch profiles for all users
  const userIds = [...new Set((allAttempts ?? []).map((a) => a.user_id))];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, email, full_name")
    .filter("id", "in", `(${userIds.join(",")})`);

  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, { email: p.email ?? "", name: p.full_name ?? "Student" }]),
  );

  // Keep only the most recent attempt per user
  const userBestAttempt = new Map<string, any>();
  for (const a of allAttempts ?? []) {
    const existing = userBestAttempt.get(a.user_id);
    if (!existing || new Date(a.submitted_at) > new Date(existing.submitted_at)) {
      userBestAttempt.set(a.user_id, a);
    }
  }

  const bestAttempts = Array.from(userBestAttempt.values());

  // Sort by score desc, then by submitted_at asc (earlier submission ranks higher on tie)
  bestAttempts.sort((a, b) => {
    if (Number(b.score ?? 0) !== Number(a.score ?? 0)) {
      return Number(b.score ?? 0) - Number(a.score ?? 0);
    }
    return new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime();
  });

  const rows = bestAttempts.map((a, i) => {
    const count = (a.correct_count ?? 0) + (a.wrong_count ?? 0);
    const acc = count ? Math.round(((a.correct_count ?? 0) / count) * 100) : 0;
    const profile = profileMap.get(a.user_id) ?? { email: "", name: "Student" };
    return {
      rank: i + 1,
      userId: a.user_id,
      name: profile.name,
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
                  key={r.userId}
                  className={r.isMe ? "leaderboard-me" : undefined}
                >
                  <td>
                    <span className="leaderboard-rank">#{r.rank}</span>
                  </td>
                  <td>
                    <span className="leaderboard-name">{r.name}</span>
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
