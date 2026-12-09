import { examMockPath } from "@/lib/public-routes";
import { publicMetadata } from "@/lib/seo";
import Link from "next/link";
import { getExams } from "@/lib/queries";

export const metadata = publicMetadata("/exams", "Explore mock exams", "Choose your Indian competitive exam, then find full-length mocks, sectional practice, PYQs and daily questions.");

export default async function ExamsPage() {
  const exams = await getExams();
  const live = exams.filter(exam => exam.status === "live");
  const soon = exams.filter(exam => exam.status !== "live");

  return (
    <div className="wrap page studio-catalogue">
      <div className="page-head">
        <div>
          <h1>Choose your exam.</h1>
          <p className="lead">
            Select an exam to explore its full-length mocks, sectional tests, daily practice and previous year papers.
          </p>
        </div>
      </div>
      {live.length > 0 && (
        <section className="block" aria-labelledby="live-heading">
          <h2 id="live-heading">Live exams</h2>
          <div className="exam-grid">
            {live.map((e) => (
              <Link
                key={e.id}
                className="exam-card live"
                prefetch={true}
                href={examMockPath(e.slug)}
                aria-label={`Open ${e.name} test series`}
              >
                <div className="exam-card-body">
                  <div className="exam-card-header">
                    <span className="exam-badge live">Live · free</span>
                    <span className="exam-name">{e.name}</span>
                  </div>
                  <p className="exam-tagline">{e.tagline}</p>
                  <div className="exam-meta">
                    <span className="meta-item">
                      <b>{e.total_questions}</b> questions
                    </span>
                    <span className="meta-item">
                      <b>{e.duration_minutes}</b> minutes
                    </span>
                    <span className="meta-item">
                      <b>{Number(e.correct_mark)}</b> /{" "}
                      {Number(e.wrong_mark) * -1} marking
                    </span>
                  </div>
                  <div className="exam-card-footer">
                    <span className="cta">Browse papers &rarr;</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {soon.length > 0 && (
        <section className="block" aria-labelledby="soon-heading">
          <h2 id="soon-heading">Coming soon</h2>
          <div className="exam-grid">
            {soon.map((e) => (
              <Link
                key={e.id}
                className="exam-card soon"
                href={examMockPath(e.slug)}
                aria-label={`Open ${e.name} test series`}
              >
                <div className="exam-card-body">
                  <div className="exam-card-header">
                    <span className="exam-badge soon">Coming soon</span>
                    <span className="exam-name">{e.name}</span>
                  </div>
                  <p className="exam-tagline">{e.tagline}</p>
                  <div className="exam-meta">
                    <span className="meta-item">
                      <b>{e.total_questions}</b> questions
                    </span>
                    <span className="meta-item">
                      <b>{e.duration_minutes}</b> minutes
                    </span>
                    <span className="meta-item">
                      <b>{Number(e.correct_mark)}</b> /{" "}
                      {Number(e.wrong_mark) * -1} marking
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="block">
        <h2>About ILoveMocks practice</h2>
        <p className="lead">
          ILoveMocks is an independent practice platform and is not affiliated with any exam authority, college or government body. Confirm official dates, eligibility and rules on the relevant exam authority’s website.
        </p>
      </section>
    </div>
  );
}
