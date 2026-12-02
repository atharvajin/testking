import Link from "next/link";
import { getExams } from "@/lib/queries";

export const metadata = { title: "Exams" };
export default async function ExamsPage() {
  const exams = await getExams();
  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Your exam, your practice.</h1>
          <p>
            One exam done properly. Start with SNAP; more test series are on the
            way.
          </p>
        </div>
      </div>
      <div className="paper-list">
        {exams
          .filter((e) => e.status === "live")
          .map((e) => (
            <Link
              className="sheet exam-library-card"
              key={e.id}
              href={"/exams/" + e.slug}
            >
              <div>
                <span className="status live">Live · free</span>
                <h2>{e.name}</h2>
                <p className="muted">{e.tagline}</p>
                <p className="inline-link space-top">Open test series</p>
              </div>
              <div className="exam-library-meta muted">
                <span>{e.total_questions} questions</span>
                <span>{e.duration_minutes} minutes</span>
                <span>Unlimited attempts</span>
              </div>
            </Link>
          ))}
      </div>
      <section className="block">
        <h2>On the reading list</h2>
        <p className="lead">
          These exams are queued next. We’ll open each series when its papers
          are ready.
        </p>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Exam</th>
                <th>Practice format</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {exams
                .filter((e) => e.status !== "live")
                .map((e) => (
                  <tr key={e.id}>
                    <td>
                      <b>{e.name}</b>
                      <span className="note">{e.tagline}</span>
                    </td>
                    <td>
                      {e.total_questions} Q · {e.duration_minutes} min
                    </td>
                    <td>
                      <span className="status soon">Coming soon</span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
