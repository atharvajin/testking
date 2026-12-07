import Link from "next/link";
import { getExams } from "@/lib/queries";
import { getAttemptsForUser } from "@/lib/queries";
import { getCatalog } from "@/lib/catalog";
import { MOCK_TYPES } from "@/lib/mock-types";
import TestTable from "@/components/TestTable";

const sectionColors: Record<string, string> = {
  english: "var(--sec-ge)",
  reasoning: "var(--sec-lr)",
  quant: "var(--sec-qa)",
  ethics: "var(--sec-em)",
};

function sectionPill(slug: string) {
  return (
    <span
      className="exam-section-pill"
      style={{ color: sectionColors[slug] || "var(--graphite)" }}
    >
      {slug.charAt(0).toUpperCase() + slug.slice(1)}
    </span>
  );
}

export const metadata = { title: "Exams - ILoveMocks" };

export default async function ExamsPage({searchParams}:{searchParams:Promise<{type?:string}>}) {
  const {type="all"}=await searchParams;
  const [exams,catalog,attempts] = await Promise.all([getExams(),getCatalog(),getAttemptsForUser()]);
  const live = exams.filter((e) => e.status === "live");
  const soon = exams.filter((e) => e.status !== "live");
  const kindCounts = MOCK_TYPES.map((type) => ({
    label: type.label,
    n: catalog.tests.filter((test) => (test.kind ?? "full") === type.kind).length,
  })).filter((entry) => entry.n > 0);
  const submitted = new Set(
    attempts.filter((a) => a.status === "submitted").map((a) => a.test_id),
  );
  const nextPaper =
    catalog.tests.find((t) => t.status === "live" && !submitted.has(t.id)) ??
    catalog.tests.find((t) => t.status === "live");

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Exams</h1>
          <p className="lead">
            Find your next paper by exam, mock type and difficulty. Full-length mocks, sectional practice, PYQs and daily practice stay in separate sections.
          </p>
        </div>
      </div>
      <div className="exams-split">
        <div className="exams-main">
          <TestTable key={type} tests={catalog.tests} attempts={attempts} exams={exams} initialKind={type}/>
        </div>
        <aside className="exams-rail" aria-label="Your next paper">
          {nextPaper && (
            <section className="rail-card">
              <h3>Your next paper</h3>
              <p className="rail-paper">{nextPaper.name}</p>
              <p className="rail-meta">
                {nextPaper.total_questions} questions · {nextPaper.duration_minutes} min ·{" "}
                {nextPaper.difficulty ?? "medium"}
              </p>
              <Link className="btn btn-pen btn-sm" href={"/tests/" + nextPaper.slug}>
                Start paper
              </Link>
            </section>
          )}
          <section className="rail-card">
            <h3>Papers by type</h3>
            <ul className="rail-list">
              {kindCounts.map((c) => (
                <li key={c.label}>
                  <span>{c.label}</span>
                  <b>{c.n}</b>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      {live.length > 0 && (
        <section className="block" aria-labelledby="live-heading">
          <h2 id="live-heading">Live exams</h2>
          <div className="exam-grid">
            {live.map((e) => (
              <Link
                key={e.id}
                className="exam-card live"
                href={"/exams/" + e.slug}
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
                  <div className="exam-sections">
                    {["english", "reasoning", "quant", "ethics"].map((s) => (
                      <span key={s} className="exam-section-pill">
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </span>
                    ))}
                  </div>
                  <div className="exam-card-footer">
                    <span className="cta">Start practicing &rarr;</span>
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
                href={"/exams/" + e.slug}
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
