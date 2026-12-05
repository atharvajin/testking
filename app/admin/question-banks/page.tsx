import { notFound, redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { QuestionBankManager } from "@/components/QuestionBankManager";
import { DeleteBankButton } from "@/components/DeleteBankButton";
import { CreateMockFromBank } from "@/components/CreateMockFromBank";
import type { QuestionBankFile } from "@/lib/admin-types";
import Link from "next/link";

const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

export const metadata = { title: "Question banks — TestKing Admin" };

export default async function QuestionBanksPage() {
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login?next=/admin/question-banks");

  const supabase = await createClient();
  const { data: bankRows, error } = await supabase
    .from("question_banks")
    .select("id, file_name, mime_type, size_bytes, status, question_count, parse_error, mock_type, created_at, imported_test_id")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) notFound();

  const banks = (bankRows ?? []) as QuestionBankFile[];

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
          <a href="/admin#top" className="admin-nav-link"><span>◈</span>Overview</a>
          <a href="/admin#users" className="admin-nav-link"><span>◉</span>Users</a>
          <a href="/admin/question-banks" className="admin-nav-link active"><span>▤</span>Question banks</a>
          <a href="/admin#reports" className="admin-nav-link"><span>⚑</span>Reports</a>
          <a href="/admin#mocks" className="admin-nav-link"><span>▥</span>Most given</a>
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

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-eyebrow">Question banks</span>
            <h1>Upload question bank</h1>
            <p>Upload CSV question banks and build mock tests from them.</p>
          </div>
          <Link className="btn btn-ghost btn-sm" href="/admin">Back to admin</Link>
        </header>

        <section className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Upload a new question bank</h2>
              <p>CSV only. Choose the mock type — the file must meet the minimum question count for that type.</p>
            </div>
          </div>
          <QuestionBankManager banks={[]} />
        </section>

        {banks.length > 0 && (
          <section className="admin-panel" style={{ marginTop: 20 }}>
            <div className="admin-panel-head">
              <div>
                <h2>Existing question banks</h2>
                <p>{banks.length} file{banks.length === 1 ? "" : "s"} uploaded.</p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data stack">
                <thead>
                  <tr>
                    <th scope="col">File</th>
                    <th scope="col">Mock type</th>
                    <th scope="col">Questions</th>
                    <th scope="col">Status</th>
                    <th scope="col">Uploaded</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {banks.map((bank) => (
                    <tr key={bank.id}>
                      <td data-label="File">
                        <b>{bank.file_name}</b>
                        {bank.parse_error && <span className="qb-error">{bank.parse_error}</span>}
                      </td>
                      <td data-label="Mock type">
                        {bank.mock_type ? (
                          <span>{bank.mock_type.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}</span>
                        ) : (
                          <span className="muted small">—</span>
                        )}
                      </td>
                      <td data-label="Questions">{bank.question_count}</td>
                      <td data-label="Status">
                        <span className={"status " + (bank.status === "imported" ? "live" : bank.status === "failed" ? "blocked" : "soon")}>
                          {bank.status === "imported" ? "Mock created" : bank.status === "failed" ? "Parse failed" : "Ready"}
                        </span>
                      </td>
                      <td data-label="Uploaded">{date(bank.created_at)}</td>
                      <td data-label="Action">
                        <DeleteBankButton bankId={bank.id} />
                        {bank.status === "parsed" && bank.question_count > 0 && (
                          <CreateMockFromBank bank={bank} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
