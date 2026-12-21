import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { getAdminDashboard, getAdminUsers, getSecurityAlerts, toggleBlockUser, resolveReportedQuestion } from "@/lib/admin-actions";
import { AdminActionButton } from "@/components/AdminActionButton";
import { requireAdminPage } from "@/lib/admin-page-access";
import { Suspense } from "react";
import { StatCards } from "@/components/boardui/StatCards";
import StudioIcon from "@/components/StudioIcon";
import QuestionContent from "@/components/QuestionContent";

export const metadata = { title: "Admin — ILoveMocks" };

const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

const ago = (value: string | null) => {
  if (!value) return "Never";
  const mins = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days}d ago` : date(value);
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: rawPage } = await searchParams;
  const page = Math.max(1, Math.floor(Number(rawPage)) || 1);
  const {user}=await requireAdminPage('/admin');

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <BrandLogo/>
          <span>
            <small>Admin console</small>
          </span>
        </div>
        <nav className="admin-nav" aria-label="Admin sections">
          <a href="#top" className="admin-nav-link active"><StudioIcon name="paper"/>Overview</a>
          <a href="#users" className="admin-nav-link"><StudioIcon name="users"/>Users</a>
          <a href="/admin/question-banks" className="admin-nav-link"><StudioIcon name="notebook"/>Question banks</a>
          <Link href="/admin/practice-library" className="admin-nav-link"><StudioIcon name="paper"/>Exam starter library</Link>
          <Link href="/admin/heatmaps" className="admin-nav-link"><StudioIcon name="chart"/>Heatmaps</Link>
          <a href="#reports" className="admin-nav-link"><StudioIcon name="flag"/>Reports</a>
          <a href="#mocks" className="admin-nav-link"><StudioIcon name="history"/>Most given</a>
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
            <Link className="btn btn-ghost btn-sm" href="/" rel="noopener noreferrer">View site</Link>
          </div>
        </header>

        <Suspense fallback={<p role="status">Loading account statistics, users and reports…</p>}><AdminPanels page={page}/></Suspense>
      </main>
    </div>
  );
}

async function AdminPanels({page}:{page:number}) {
  const started=performance.now();
  const [{ stats, reported, mostGiven }, usersPage, alerts] = await Promise.all([
    getAdminDashboard(),
    getAdminUsers(page),
    getSecurityAlerts(),
  ]);
  const topMock = mostGiven[0]?.attempt_count ?? 1;
  const users = usersPage.users;
  const pageCount = Math.max(1, Math.ceil(usersPage.total / usersPage.pageSize));

  console.info(JSON.stringify({event:'admin_data_timing',durationMs:Math.round(performance.now()-started)}));
  return <>
        {alerts.length > 0 && (
          <section className="admin-panel" id="alerts" aria-label="Security alerts">
            <div className="admin-panel-head">
              <div>
                <h2>Security alerts</h2>
                <p>Unusual activity detected in the last seven days. Investigate before dismissing.</p>
              </div>
              <span className="admin-count">{alerts.length}</span>
            </div>
            <ul className="space-top">
              {alerts.map((alert) => (
                <li key={alert.id}>
                  <b>{alert.kind.replace(/_/g, " ")}</b> — {alert.detail}{" "}
                  <span className="muted">{date(alert.occurred_at)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <StatCards label="Account overview" stats={[
          { value: stats.totalUsers.toLocaleString("en-IN"), label: "Total users" },
          { value: stats.activeUsers.toLocaleString("en-IN"), label: "Recent sign-ins", description: "Within the last 30 minutes" },
          { value: stats.guestUsers.toLocaleString("en-IN"), label: "Guests" },
          { value: stats.bannedUsers.toLocaleString("en-IN"), label: "Blocked" },
        ]}/>

        <div className="admin-split admin-split-2-1">
          <section className="admin-panel" id="users">
            <div className="admin-panel-head">
              <div>
                <h2>Users</h2>
                <p>Online means signed in within the last 30 minutes. Blocked accounts cannot practise.</p>
              </div>
              <span className="admin-count">{usersPage.total}</span>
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
                        <span className={"status " + (u.is_banned ? "blocked" : u.is_online ? "live" : "soon")}>
                          {u.is_banned ? "Blocked" : u.is_online ? "Online" : "Offline"}
                        </span>
                      </td>
                      <td data-label="Joined">{date(u.created_at)}</td>
                      <td data-label="Last sign-in">{u.last_login_at ? ago(u.last_login_at) : "Never"}</td>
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
            {pageCount > 1 && (
              <nav className="admin-pager" aria-label="Users pages">
                {page > 1 ? (
                  <Link className="btn btn-quiet btn-sm" href={`/admin?page=${page - 1}#users`}>Prev</Link>
                ) : (
                  <span className="btn btn-quiet btn-sm" aria-disabled="true">Prev</span>
                )}
                <span className="admin-pager-info">Page {page} of {pageCount}</span>
                {page < pageCount ? (
                  <Link className="btn btn-quiet btn-sm" href={`/admin?page=${page + 1}#users`}>Next</Link>
                ) : (
                  <span className="btn btn-quiet btn-sm" aria-disabled="true">Next</span>
                )}
              </nav>
            )}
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
                        <p className="space-top"><QuestionContent text={r.question_stem ?? "Question unavailable"}/></p>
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
  </>;
}
