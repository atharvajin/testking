import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { useState } from "react";
import {
  getAdminStats,
  listUsers,
  toggleBlockUser,
  uploadQuestionBank,
  listReportedQuestions,
  listMostGivenMocks,
} from "@/lib/admin-actions";

export const metadata = { title: "Admin — TestKing" };

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect("/dashboard");

  const [stats, users, reported, mostGiven] = await Promise.all([
    getAdminStats(),
    listUsers(),
    listReportedQuestions(),
    listMostGivenMocks(),
  ]);

  const name =
    (user.user_metadata?.full_name as string | undefined) ||
    user.email ||
    "Admin";

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Admin Console</h1>
          <p>
            Manage users, question banks, and reported issues for TestKing.
          </p>
        </div>
        <div className="row">
          <Link className="btn btn-ghost" href="/dashboard">
            Back to dashboard
          </Link>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              // sign out handled by form action
            }}
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Stats cards */}
      <section className="block">
        <div className="stats">
          <div>
            <b>{stats.totalUsers}</b>
            <span>Total users</span>
          </div>
          <div>
            <b>{stats.activeUsers}</b>
            <span>Active users</span>
          </div>
          <div>
            <b>{stats.guestUsers}</b>
            <span>Guest users</span>
          </div>
          <div>
            <b>{stats.bannedUsers}</b>
            <span>Blocked users</span>
          </div>
        </div>
      </section>

      <div className="dash-grid space-top">
        {/* User management */}
        <section className="sheet pad">
          <h2 className="section-title">Users</h2>
          <p className="lead">
            View and block/unblock any user account.
          </p>
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th>User</th>
                  <th className="r">Email</th>
                  <th className="r">Status</th>
                  <th className="r">Joined</th>
                  <th className="r">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <b>{u.full_name || u.email || "User"}</b>
                    </td>
                    <td className="r">{u.email}</td>
                    <td className="r">
                      <span
                        className={
                          "status " +
                          (u.is_banned ? "soon" : "live")
                        }
                      >
                        {u.is_banned ? "Blocked" : "Active"}
                      </span>
                    </td>
                    <td className="r hide-sm">
                      {new Date(u.created_at).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="r">
                      <button
                        className={
                          "btn " +
                          (u.is_banned ? "btn-pen" : "btn-ghost") +
                          " btn-sm"
                        }
                        onClick={() =>
                          toggleBlockUser(u.id, !u.is_banned)
                        }
                      >
                        {u.is_banned ? "Unblock" : "Block"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {users.length === 0 && (
            <div className="empty">
              <h3>No users.</h3>
              <p>No accounts have been created yet.</p>
            </div>
          )}
        </section>

        {/* Question bank upload */}
        <section className="sheet pad">
          <h2 className="section-title">Upload Question Bank</h2>
          <p className="lead">
            Upload a JSON question bank for SNAP or any other exam. Sections,
            questions, options, and answers are created or updated automatically.
          </p>
          <QuestionBankUploadForm />
        </section>
      </div>

      <div className="dash-grid space-top">
        {/* Reported questions */}
        <section className="sheet pad">
          <h2 className="section-title">Reported Questions</h2>
          <p className="lead">
            Questions flagged by students. Review and fix the question bank.
          </p>
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th>Question</th>
                  <th className="r">Reported by</th>
                  <th className="r">Category</th>
                  <th className="r">Reported</th>
                  <th className="r">Details</th>
                </tr>
              </thead>
              <tbody>
                {reported.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <b>Q#{r.question_id}</b>
                      <p className="muted small" style={{ marginTop: 4 }}>
                        {r.question_stem
                          ? r.question_stem.slice(0, 120) + (r.question_stem.length > 120 ? "…" : "")
                          : "—"}
                      </p>
                    </td>
                    <td className="r">
                      {r.user_name || r.user_email || "Unknown"}
                      <p className="muted small">{r.user_email}</p>
                    </td>
                    <td className="r">{r.category}</td>
                    <td className="r hide-sm">
                      {new Date(r.created_at).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        timeZone: "Asia/Kolkata",
                      })}
                    </td>
                    <td className="r">
                      <Link
                        className="btn btn-quiet btn-sm"
                        href={`/results/${r.attempt_id}`}
                      >
                        View attempt
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {reported.length === 0 && (
            <div className="empty">
              <h3>No reported questions.</h3>
              <p>Students haven't flagged any issues yet.</p>
            </div>
          )}
        </section>

        {/* Most given mock */}
        <section className="sheet pad">
          <h2 className="section-title">Most Given Mocks</h2>
          <p className="lead">
            Mocks with the highest number of submitted attempts.
          </p>
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th>Mock</th>
                  <th className="r">Attempts</th>
                </tr>
              </thead>
              <tbody>
                {mostGiven.map((m, i) => (
                  <tr key={i}>
                    <td>
                      <b>{m.test_name}</b>
                    </td>
                    <td className="r">{m.attempt_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {mostGiven.length === 0 && (
            <div className="empty">
              <h3>No mocks yet.</h3>
              <p>No submitted attempts recorded.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function QuestionBankUploadForm() {
  const [json, setJson] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const bank = JSON.parse(json);
      const result = await uploadQuestionBank(bank);
      if (result.ok) {
        setMessage({ type: "success", text: "Question bank uploaded successfully." });
        setJson("");
      } else {
        setMessage({ type: "error", text: result.error || "Upload failed." });
      }
    } catch (e: any) {
      setMessage({ type: "error", text: e.message || "Invalid JSON." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="report-form">
      <div className="field">
        <label htmlFor="question-bank-json">Question bank JSON</label>
        <textarea
          id="question-bank-json"
          rows={12}
          value={json}
          onChange={(e) => setJson(e.target.value)}
          placeholder='{
  "exam_slug": "snap",
  "exam_name": "SNAP 2026",
  "test_slug": "snap-mock-01",
  "test_name": "SNAP Mock Test 01",
  "duration_minutes": 60,
  "correct_mark": 1,
  "wrong_mark": -0.25,
  "sections": [
    {
      "section_name": "General English",
      "section_slug": "ge",
      "position": 1,
      "stem": "Sample question?",
      "options": ["A", "B", "C", "D"],
      "correct_index": 0,
      "explanation": "Explanation here.",
      "topic": "Vocabulary",
      "difficulty": "medium"
    }
  ]
}'/>
      </div>
      {message && (
        <p
          className={`notice ${message.type === "success" ? "success" : "error"}`}
          role={message.type === "success" ? "status" : "alert"}
        >
          {message.text}
        </p>
      )}
      <button className="btn btn-pen btn-sm" disabled={busy}>
        {busy ? "Uploading…" : "Upload Question Bank"}
      </button>
      <p className="muted small space-top">
        Each section must have matching section_name and section_slug across all
        its questions. Existing exams, tests, sections, and questions are
        updated on conflict (upsert).
      </p>
    </form>
  );
}
