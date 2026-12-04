import Link from "next/link";
import { getAdminDashboard, toggleBlockUser, resolveReportedQuestion } from "@/lib/admin-actions";
import { AdminQuestionUpload } from "@/components/AdminQuestionUpload";
import { AdminActionButton } from "@/components/AdminActionButton";

export const metadata = { title: "Admin — TestKing" };
const date = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function AdminPage() {
  const { stats, users, reported, mostGiven } = await getAdminDashboard();
  return <div className="wrap page">
    <div className="page-head">
      <div><h1>Admin Console</h1><p>Manage accounts, question banks, and reported issues.</p></div>
      <div className="row">
        <Link className="btn btn-ghost" href="/dashboard">Back to dashboard</Link>
        <form action="/auth/signout" method="post"><button className="btn btn-ghost btn-sm">Sign out</button></form>
      </div>
    </div>
    <section className="block"><div className="stats">
      {[[stats.totalUsers,"Total users"],[stats.activeUsers,"Unblocked users"],[stats.guestUsers,"Guest users"],[stats.bannedUsers,"Blocked users"]].map(([value,label]) => <div key={label}><b>{value}</b><span>{label}</span></div>)}
    </div></section>
    <div className="dash-grid space-top">
      <section className="sheet pad">
        <h2 className="section-title">Users</h2><p className="lead">Blocked accounts cannot access practice. Administrator accounts are protected.</p>
        <div className="table-wrap"><table className="data stack">
          <thead><tr><th scope="col">User</th><th scope="col">Email</th><th scope="col">Status</th><th scope="col">Joined</th><th scope="col">Last sign-in</th><th scope="col">Action</th></tr></thead>
          <tbody>{users.map(u => <tr key={u.id}>
            <td data-label="User"><b>{u.full_name || "User"}</b>{u.is_admin && <span className="chip">Admin</span>}</td>
            <td data-label="Email">{u.email || "—"}</td>
            <td data-label="Status"><span className={"status " + (u.is_banned ? "soon" : "live")}>{u.is_banned ? "Blocked" : "Active"}</span></td>
            <td data-label="Joined">{date(u.created_at)}</td>
            <td data-label="Last sign-in">{u.last_login_at ? date(u.last_login_at) : "—"}</td>
            <td data-label="Action">{u.is_admin ? "Protected" : <AdminActionButton action={toggleBlockUser.bind(null,u.id,!u.is_banned)} label={u.is_banned ? "Unblock" : "Block"} pendingLabel="Saving…" />}</td>
          </tr>)}</tbody>
        </table></div>
        {!users.length && <p className="muted space-top">No accounts yet.</p>}
      </section>
      <section className="sheet pad"><h2 className="section-title">Upload Question Bank</h2><p className="lead">Import an exam and mock in one transaction. Previous attempt snapshots are preserved.</p><AdminQuestionUpload /></section>
    </div>
    <div className="dash-grid space-top">
      <section className="sheet pad"><h2 className="section-title">Reported Questions</h2>
        <p className="lead">Review the original question and report. After correcting it, resolve its reports to make the question available again.</p>
        <div className="table-wrap"><table className="data stack">
          <thead><tr><th scope="col">Question</th><th scope="col">Reported by</th><th scope="col">Category</th><th scope="col">Reported</th><th scope="col">Details</th></tr></thead>
          <tbody>{reported.map(r => <tr key={r.id}>
            <td data-label="Question"><b>{r.question_stem ? r.question_stem.slice(0,120) : "Question unavailable"}</b></td>
            <td data-label="Reported by">{r.user_name || "Student"}<p className="muted small">{r.user_email}</p></td>
            <td data-label="Category">{r.category}</td><td data-label="Reported">{date(r.created_at)}</td>
            <td data-label="Details"><details><summary>View report</summary><p className="space-top">{r.message || "No description provided."}</p>
              <p className="space-top">{r.question_stem}</p>
              {r.options && <ol type="A">{r.options.map((option,i) => <li key={i}>{option}{i === r.correct_index ? " (correct)" : ""}</li>)}</ol>}
              {r.explanation && <p className="muted space-top">{r.explanation}</p>}
              {r.resolved ? <p className="status live space-top">Resolved</p> : <div className="space-top"><AdminActionButton action={resolveReportedQuestion.bind(null,r.id)} label="Resolve reports for this question" pendingLabel="Resolving…" /></div>}
            </details></td>
          </tr>)}</tbody>
        </table></div>
        {!reported.length && <p className="muted space-top">No reported questions.</p>}
      </section>
      <section className="sheet pad"><h2 className="section-title">Most Given Mocks</h2><p className="lead">Genuine submitted attempts, including retakes. Sample records are excluded.</p>
        <div className="table-wrap"><table className="data stack"><thead><tr><th scope="col">Mock</th><th scope="col" className="r">Attempts</th></tr></thead>
          <tbody>{mostGiven.map(m => <tr key={m.test_id}><td data-label="Mock"><Link href={"/leaderboard/"+m.test_id}>{m.test_name}</Link></td><td data-label="Attempts" className="r">{m.attempt_count}</td></tr>)}</tbody>
        </table></div>{!mostGiven.length && <p className="muted space-top">No submitted attempts yet.</p>}
      </section>
    </div>
  </div>;
}
