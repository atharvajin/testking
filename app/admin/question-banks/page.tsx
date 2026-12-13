import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { adminAccess } from "@/lib/admin-access";
import { getQuestionBankPage } from "@/lib/question-bank-data";
import Pagination from "@/components/Pagination";
import { pageCount } from "@/lib/pagination";
import { QuestionBankManager } from "@/components/QuestionBankManager";
import { ArchiveBankButton } from "@/components/ArchiveBankButton";
import { CreateMockFromBank } from "@/components/CreateMockFromBank";
import Link from "next/link";
import StudioIcon from "@/components/StudioIcon";

const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

export const metadata = { title: "Question banks — ILoveMocks Admin" };

export default async function QuestionBanksPage({searchParams}:{searchParams:Promise<{page?:string}>}) {
  const denied=await adminAccess();
  if(denied===401)redirect('/login?next=/admin/question-banks');
  if(denied)redirect('/account/security');
  const {data:{user}}=await getUser();
  const filters=await searchParams;
  const {banks,total,page}=await getQuestionBankPage(filters.page);
  if(page>pageCount(total))redirect('/admin/question-banks?page='+pageCount(total));

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="admin-brand-mark" aria-hidden="true">IM</span>
          <span>
            <b>ILoveMocks</b>
            <small>Admin console</small>
          </span>
        </div>
        <nav className="admin-nav" aria-label="Admin sections">
          <a href="/admin#top" className="admin-nav-link"><StudioIcon name="paper"/>Overview</a>
          <a href="/admin#users" className="admin-nav-link"><StudioIcon name="users"/>Users</a>
          <a href="/admin/question-banks" className="admin-nav-link active"><StudioIcon name="notebook"/>Question banks</a>
          <a href="/admin#reports" className="admin-nav-link"><StudioIcon name="flag"/>Reports</a>
          <a href="/admin#mocks" className="admin-nav-link"><StudioIcon name="history"/>Most given</a>
        <Link href="/admin/heatmaps" className="admin-nav-link"><StudioIcon name="chart"/>Heatmaps</Link>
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
              <p>CSV only. Upload 1–500 questions, then configure the paper’s question count, timing and marking rules.</p>
            </div>
          </div>
          <QuestionBankManager banks={[]} afterUploadHref={page>1?"/admin/question-banks":undefined} uploadOnly />
        </section>

        <section className="admin-panel" style={{ marginTop: 20 }}>
          <div className="admin-panel-head">
            <div>
              <h2>CSV template &amp; column guide</h2>
              <p><a href="/templates/xat-question-bank-template.csv" download>Download XAT CSV example</a> · Four example rows, not a full-length mock. Use VALR, DM, QADI and GK sections. XAT requires option_e; answer may be A–E or 1–5.</p>
              <p>Download the template, fill in your questions, then upload it.</p>
            </div>
          </div>
          <div className="admin-panel-body">
            <div className="csv-template">
              <p className="muted small">Required columns:</p>
              <table className="data" aria-label="CSV column guide">
                <thead>
                  <tr>
                    <th scope="col">Column</th>
                    <th scope="col">Also accepted as</th>
                    <th scope="col">Example</th>
                    <th scope="col">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td data-label="Column"><b>question</b></td>
                    <td data-label="Also accepted as">stem, question text</td>
                    <td data-label="Example">What is the capital of India?</td>
                    <td data-label="Notes">Question text (required)</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>option_a</b></td>
                    <td data-label="Also accepted as">option_a, a, 1</td>
                    <td data-label="Example">New Delhi</td>
                    <td data-label="Notes">Option A (required)</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>option_b</b></td>
                    <td data-label="Also accepted as">option_b, b, 2</td>
                    <td data-label="Example">Mumbai</td>
                    <td data-label="Notes">Option B (required)</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>option_c</b></td>
                    <td data-label="Also accepted as">option_c, c, 3</td>
                    <td data-label="Example">Kolkata</td>
                    <td data-label="Notes">Option C (required)</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>option_d</b></td>
                    <td data-label="Also accepted as">option_d, d, 4</td>
                    <td data-label="Example">Chennai</td>
                    <td data-label="Notes">Option D (required)</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>answer</b></td>
                    <td data-label="Also accepted as">correct answer, key, ans</td>
                    <td data-label="Example">a</td>
                    <td data-label="Notes">a/b/c/d or 1/2/3/4 (required)</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>section</b></td>
                    <td data-label="Also accepted as">section name, subject, category</td>
                    <td data-label="Example">General Knowledge</td>
                    <td data-label="Notes">Defaults to "General"</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>topic</b></td>
                    <td data-label="Also accepted as">sub_topic, subtopic</td>
                    <td data-label="Example">Capitals</td>
                    <td data-label="Notes">Optional topic</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>difficulty</b></td>
                    <td data-label="Also accepted as">level</td>
                    <td data-label="Example">easy</td>
                    <td data-label="Notes">easy/medium/hard</td>
                  </tr>
                  <tr>
                    <td data-label="Column"><b>explanation</b></td>
                    <td data-label="Also accepted as">solution, reason</td>
                    <td data-label="Example">New Delhi is the capital.</td>
                    <td data-label="Notes">Optional explanation</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="csv-example">
              <p className="muted small">Example CSV (save as .csv and upload):</p>
              <div className="csv-code">
                question,option_a,option_b,option_c,option_d,answer,section,topic,difficulty,explanation{"\n"}
                What is the capital of India?,New Delhi,Mumbai,Kolkata,Chennai,a,General Knowledge,Capitals,easy,New Delhi is the capital of India.{"\n"}
                Which planet is known as the Red Planet?,Venus,Mars,Jupiter,Saturn,b,Science,Astronomy,medium,Mars appears red.{"\n"}
                What is 2 + 2?,3,4,5,6,b,Math,Arithmetic,easy,Two plus two equals four.
              </div>
            </div>
          </div>
        </section>

        {banks.length > 0 && (
          <section className="admin-panel" style={{ marginTop: 20 }}>
            <div className="admin-panel-head">
              <div>
                <h2>Existing question banks</h2>
                <p>{total} file{total === 1 ? "" : "s"} uploaded.</p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data stack" aria-label="Existing question banks">
                <thead>
                  <tr>
                    <th scope="col">File</th>
                    <th scope="col">Mock type</th>
                    <th scope="col">Difficulty</th>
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
                      <td data-label="Difficulty">{bank.difficulty??"medium"}</td>
                      <td data-label="Questions">{bank.question_count}</td>
                      <td data-label="Status">
                        <span className={"status " + (bank.status === "imported" ? "live" : bank.status === "failed" ? "blocked" : "soon")}>
                          {bank.archived_at ? "Archived" : bank.status === "imported" ? "Mock created" : bank.status === "failed" ? "Parse failed" : "Ready"}
                        </span>
                      </td>
                      <td data-label="Uploaded">{date(bank.created_at)}</td>
                      <td data-label="Action">
                        {bank.status==="imported" && !bank.archived_at && <Link className="btn btn-quiet btn-sm" href="/exams">View in Exams</Link>}
                        {!bank.archived_at&&<ArchiveBankButton bankId={bank.id} />}
                        {!bank.archived_at && bank.status === "parsed" && bank.question_count > 0 && (
                          <CreateMockFromBank bank={bank} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} total={total} path="/admin/question-banks" label="question banks"/>
          </section>
        )}
      </main>
    </div>
  );
}
