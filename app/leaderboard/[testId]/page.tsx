import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID } from "@/lib/exam";
import type { MockLeaderboard } from "@/lib/types";

export const metadata = { title: "Leaderboard - TestKing" };

export default async function LeaderboardPage({ params, searchParams }: {
  params: Promise<{ testId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { testId } = await params;
  if (!UUID.test(testId)) notFound();
  const { page: rawPage } = await searchParams;
  const page = Number(rawPage ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/leaderboard/${testId}`);
  const { data: test, error: testError } = await supabase.from("tests")
    .select("id, name, slug, kind, owner_id").eq("id", testId).maybeSingle();
  if (testError) throw new Error("Could not load this mock.");
  if (!test || test.owner_id || test.kind === "personalized") notFound();
  const { data, error } = await supabase.rpc("get_mock_leaderboard", { p_test_id: testId, p_page: page });
  if (error || !data) throw new Error("Could not load this mock’s leaderboard.");
  const board = data as MockLeaderboard;
  if (page > 1 && !board.rows.length) notFound();
  const pages = Math.max(1, Math.ceil(board.total / 50));
  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <Link href="/exams" className="small">All exams</Link>
          <h1 className="space-top">Leaderboard: {test.name}</h1>
          <p className="lead">{board.realTotal} real student{board.realTotal === 1 ? "" : "s"} and {board.demoTotal} demo participants. Each real student’s latest submission counts. Equal scores share a rank.</p>
        </div>
      </div>
      <div className="table-wrap">
        <table className="leaderboard-table">
          <thead><tr><th scope="col">Rank</th><th scope="col">Name</th><th scope="col" className="r">Score</th><th scope="col" className="r">Accuracy</th><th scope="col" className="r">Submitted</th></tr></thead>
          <tbody>
            {board.rows.length ? board.rows.map((r) => (
              <tr key={r.ordinal} className={r.isMe ? "leaderboard-me" : undefined}>
                <td><span className="leaderboard-rank">#{r.rank}</span></td>
                <td><span className="leaderboard-name">{r.name}{r.isMe ? " (you)" : ""}</span></td>
                <td className="r leaderboard-score">{r.score}</td>
                <td className="r">{r.accuracy === null ? "—" : r.accuracy + "%"}</td>
                <td className="r">{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "Sample data"}</td>
              </tr>
            )) : <tr><td colSpan={5} className="muted" style={{ textAlign: "center", padding: 32 }}>No submitted attempts yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && <nav className="cta-row space-top" aria-label="Leaderboard pages">
        {page > 1 && <Link className="btn btn-ghost" href={`/leaderboard/${testId}?page=${page-1}`}>Previous</Link>}
        <span>Page {page} of {pages}</span>
        {page < pages && <Link className="btn btn-ghost" href={`/leaderboard/${testId}?page=${page+1}`}>Next</Link>}
      </nav>}
      <div className="nudge space-top">
        <div><b>Your rank:</b> {board.myRank === null ? "— (take the mock to appear here)" : `#${board.myRank} of ${board.total} including demos`}{board.myRealRank !== null && <p className="muted small">Among real students: #{board.myRealRank} of {board.realTotal}</p>}</div>
        <Link className="btn btn-pen" href={"/tests/" + test.slug}>Back to mock</Link>
      </div>
    </div>
  );
}
