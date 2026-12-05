import Link from "next/link";
import { getAdminDashboard, toggleBlockUser, resolveReportedQuestion } from "@/lib/admin-actions";
import { AdminActionButton } from "@/components/AdminActionButton";
import { QuestionBankManager } from "@/components/QuestionBankManager";
import { createClient, getUser } from "@/lib/supabase/server";
import type { QuestionBankFile } from "@/lib/admin-types";

export const metadata = { title: "Admin — TestKing" };

const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

export default async function AdminPage() {
  const { stats, users, reported, mostGiven } = await getAdminDashboard();
  const supabase = await createClient();
  const [{ data: { user } }, { data: bankRows }] = await Promise.all([
    getUser(),
    supabase
      .from("question_banks")
      .select("id, file_name, mime_type, size_bytes, status, question_count, parse_error, created_at, imported_test_id")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const banks = (bankRows ?? []) as QuestionBankFile[];
  const topMock = mostGiven[0]?.attempt_count ?? 1;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="admin-brand-mark" aria-hidden="true">TK</span>
          <span>
            <b>TestKing</b>
            <small>Admin console</small>
          </span>
        </div>
        <nav className="admin-nav" aria-label="Admin sections">
          <a href="#top" className="admin-nav-link active"><span>◈</span>Overview</a>
          <a href="#users" className="admin-nav-link"><span>◉</span>Users</a>
          <a href="#questions" className="admin-nav-link"><span>▤</span>Question banks</a>
          <a href="#reports" className="admin-nav-link"><span>⚑</span>Reports</a>
          <a href="#mocks" className="admin-nav-link"><span>▥</span>Most given</a>
        </nav>
        <div className="admin-side-foot">
          <div className="admin-who">
            <span className="admin-avatar" aria-hidden="true">
              {(user?.email ?? "A").slice(0, 1).toUpperCase()}
            </span>
            <span>
              <b>{user?.user_metadata?.full_name ?? "Administrator"}</b>
              <small>{user?.email}</small>
            </span>
          </div>
          <form action="/auth/signout" method="post">
            <button className="admin-signout-btn">Sign out</button>
          </form>
        </div>
      </aside>

      <main className="admin-main" id="top">
        <header className="admin-topbar">
          <div>
            <span className="admin-eyebrow">Operations</span>
            <h1>Admin dashboard</h1>
            <p>Accounts, question banks and reported issues in one place.</p>
          </div>
          <div className="admin-top-actions">
            <Link className="btn btn-ghost btn-sm" href="/" target="_blank" rel="noopener noreferrer">View site</Link>
            <span className="admin-live"><i aria-hidden="true" />Live</span>
          </div>
        </header>

        <section className="admin-stats" aria-label="Key numbers">
          {[
            { value: stats.totalUsers, label: "Total users", icon: "◉", tone: "pen" },
            { value: stats.activeUsers, label: "Active", icon: "✓", tone: "green" },
            { value: stats.guestUsers, label: "Guests", icon: "◌", tone: "amber" },
            { value: stats.bannedUsers, label: "Blocked", icon: "⊘", tone: "red" },
          ].map((card) => (
            <article key={card.label} className={"admin-stat-card tone-" + card.tone}>
              <span className="admin-stat-icon" aria-hidden="true">{card.icon}</span>
              <b>{card.value}</b>
              <span>{card.label}</span>
            </article>
          ))}
        </section>

        <div className="admin-split admin-split-2-1">
          <section className="admin-panel" id="users">
            <div className="admin-panel-head">
              <div>
                <h2>Users</h2>
                <p>Blocked accounts cannot practise. Administrators are protected.</p>
              </div>
              <span className="admin-count">{users.length}</span>
            </div>
            <div className="table-wrap">
              <table className="data stack">
                <thead>
                  <tr>
                    <th scope="col">User</th>
                    <th scope="col">Email</th>
                    <th scope="col">Status</th>
                    <th scope="col">Joined</th>
                    <th scope="col">Last sign-in</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td data-label="User">
                        <b>{u.full_name || "User"}</b>
                        {u.is_admin && <span className="chip">Admin</span>}
                      </td>
                      <td data-label="Email">{u.email || "—"}</td>
                      <td data-label="Status">
                        <span className={"status " + (u.is_banned ? "soon" : "live")}>
                          {u.is_banned ? "Blocked" : "Active"}
                        </span>
                      </td>
                      <td data-label="Joined">{date(u.created_at)}</td>
                      <td data-label="Last sign-in">{u.last_login_at ? date(u.last_login_at) : "—"}</td>
                      <td data-label="Action">
                        {u.is_admin ? (
                          <span className="muted small">Protected</span>
                        ) : (
                          <AdminActionButton
                            action={toggleBlockUser.bind(null, u.id, !u.is_banned)}
                            label={u.is_banned ? "Unblock" : "Block"}
                            pendingLabel="Saving…"
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!users.length && <p className="muted space-top">No accounts yet.</p>}
          </section>

          <section className="admin-panel" id="mocks">
            <div className="admin-panel-head">
              <div>
                <h2>Most given mocks</h2>
                <p>Genuine submitted attempts, including retakes.</p>
              </div>
            </div>
            <ol className="admin-mocks">
              {mostGiven.map((m, i) => (
                <li key={m.test_id}>
                  <span className="admin-mock-rank">{i + 1}</span>
                  <div className="admin-mock-body">
                    <b>{m.test_name}</b>
                    <div className="admin-mock-bar" aria-hidden="true">
                      <i style={{ width: Math.max(4, Math.round((m.attempt_count / topMock) * 100)) + "%" }} />
                    </div>
                  </div>
                  <span className="admin-mock-count">{m.attempt_count}</span>
                </li>
              ))}
            </ol>
            {!mostGiven.length && <p className="muted space-top">No submitted attempts yet.</p>}
          </section>
        </div>

        <section className="admin-panel" id="questions">
          <div className="admin-panel-head">
            <div>
              <h2>Question banks</h2>
              <p>Upload PDF, DOCX or CSV. We read the questions, keep the file, and build a new mock from it.</p>
            </div>
          </div>
          <QuestionBankManager banks={banks} />
        </section>

        <section className="admin-panel" id="reports">
          <div className="admin-panel-head">
            <div>
              <h2>Reported questions</h2>
              <p>Review the report, fix the question, then resolve it to make it available again.</p>
            </div>
            <span className="admin-count">{reported.length}</span>
          </div>
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th scope="col">Question</th>
                  <th scope="col">Reported by</th>
                  <th scope="col">Category</th>
                  <th scope="col">Reported</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {reported.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Question">
                      <b>{r.question_stem ? r.question_stem.slice(0, 120) : "Question unavailable"}</b>
                    </td>
                    <td data-label="Reported by">
                      {r.user_name || "Student"}
                      <p className="muted small">{r.user_email}</p>
                    </td>
                    <td data-label="Category">{r.category}</td>
                    <td data-label="Reported">{date(r.created_at)}</td>
                    <td data-label="Details">
                      <details>
                        <summary>View report</summary>
                        <p className="space-top">{r.message || "No description provided."}</p>
                        <p className="space-top">{r.question_stem}</p>
                        {r.options && (
                          <ol type="A">
                            {r.options.map((option, i) => (
                              <li key={i}>
                                {option}
                                {i === r.correct_index ? " (correct)" : ""}
                              </li>
                            ))}
                          </ol>
                        )}
                        {r.explanation && <p className="muted space-top">{r.explanation}</p>}
                        {r.resolved ? (
                          <p className="status live space-top">Resolved</p>
                        ) : (
                          <div className="space-top">
                            <AdminActionButton
                              action={resolveReportedQuestion.bind(null, r.id)}
                              label="Resolve reports for this question"
                              pendingLabel="Resolving…"
                            />
                          </div>
                        )}
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!reported.length && <p className="muted space-top">No reported questions.</p>}
        </section>
      </main>
    </div>
  );
}
