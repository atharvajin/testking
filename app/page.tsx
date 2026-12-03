import Link from "next/link";
import { getExams, getSections, getTestsForExam } from "@/lib/queries";

// Cache landing page for 1 hour (static at build time, revalidate hourly)
export const dynamic = "force-static";
export const revalidate = 3600;
import { ExamPattern } from "@/components/ExamPattern";
import TestCountdown from "@/components/TestCountdown";
import TestTable from "@/components/TestTable";

const FEATURES = [
  {
    title: "SNAP-true pattern",
    body: "60 questions, 60 minutes, 10/20/20/10 sections, one shared clock and no sectional limits.",
  },
  {
    title: "Ethics from day one",
    body: "10 Ethics, Morality & Values questions included in every full mock.",
  },
  {
    title: "Target time per question",
    body: "Each question shows the ideal time, derived from the section clock.",
  },
  {
    title: "Where the clock went",
    body: "Time map, time sinks and marks per minute by section after every mock.",
  },
  {
    title: "What-if score",
    body: "See how many marks skipping your wrong answers would have gained you.",
  },
  {
    title: "Guessing coach",
    body: "Expected value shown for every unattempted question — guess only when it pays.",
  },
];

const STATS = [
  { label: "Free SNAP mocks", value: "5" },
  { label: "Questions per mock", value: "60" },
  { label: "Minutes per mock", value: "60" },
  { label: "Ethics questions", value: "10" },
];

export default async function Home() {
  const exams = await getExams();
  const exam = exams.find((e) => e.slug === "snap");
  const tests = exam ? await getTestsForExam(exam.id) : [];
  const first = tests.find((t) => t.status === "live");
  const sections = first ? await getSections(first.id) : [];
  const startHref = first ? "/tests/" + first.slug : "/exams/snap";
  const correctMark = Number(exam?.correct_mark ?? 1);
  const wrongMark = Number(exam?.wrong_mark ?? -0.25);
  const minutes = exam?.duration_minutes ?? 60;
  const total = exam?.total_questions ?? 60;

  return (
    <>
      <section className="tk-hero" aria-labelledby="hero-title">
        <div className="wrap">
          <div className="hero-eyebrow">SNAP 2026 · Free practice mocks</div>
          <h1 id="hero-title">SNAP 2026 mock tests.<br />Practise exactly that.</h1>
          <p className="hero-lede">
            Full-length mocks on the SNAP practice pattern — 60 questions, 60
            minutes, Ethics section included — in an exam-style screen with
            clear results and explanations. Every mock is free.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-pen btn-lg" href={startHref}>
              Start free mock
            </Link>
            <Link className="btn btn-ghost btn-lg" href="/incorrect-questions">
              Review incorrect questions
            </Link>
          </div>
          <div className="hero-stats">
            {STATS.map((s) => (
              <div key={s.label} className="hero-stat">
                <span className="hero-stat-value">{s.value}</span>
                <span className="hero-stat-label">{s.label}</span>
              </div>
            ))}
          </div>
          <TestCountdown compact />
        </div>
      </section>

      <section className="tk-pattern block" aria-labelledby="pattern-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="pattern-title">How the practice paper is set</h2>
            <p className="lead">
              {total} questions, {minutes} minutes, {sections.length} sections,
              one shared clock. Move between sections freely.
            </p>
          </div>
          <div className="pattern-cards">
            <div className="pattern-card">
              <span className="pattern-number">10</span>
              <span className="pattern-label">General English</span>
            </div>
            <div className="pattern-card">
              <span className="pattern-number">20</span>
              <span className="pattern-label">Analytical &amp; Logical Reasoning</span>
            </div>
            <div className="pattern-card">
              <span className="pattern-number">20</span>
              <span className="pattern-label">Quantitative, DI &amp; DS</span>
            </div>
            <div className="pattern-card">
              <span className="pattern-number">10</span>
              <span className="pattern-label">Ethics, Morality &amp; Values</span>
            </div>
          </div>
          <div className="pattern-note">
            <span className="mark">+{correctMark}</span> right ·{" "}
            <span className="mark">{wrongMark === -0.25 ? "−¼" : wrongMark}</span>{" "}
            wrong · <span className="mark">0</span> left. No sectional time
            limits.
          </div>
        </div>
      </section>

      <section className="tk-features block" aria-labelledby="features-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="features-title">Why practise with TestKing</h2>
            <p className="lead">
              Most free mocks stop at a score. TestKing shows you the working
              behind every mark.
            </p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((f) => (
              <article key={f.title} className="feature-card">
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {sections.length > 0 && (
        <section className="tk-blueprint block" aria-labelledby="blueprint-title">
          <div className="wrap">
            <div className="section-head">
              <h2 id="blueprint-title">Section blueprint</h2>
              <p className="lead">
                One clock for the whole paper. Choose your section order and
                move between questions freely.
              </p>
            </div>
            <ExamPattern sections={sections} />
          </div>
        </section>
      )}

      <section className="tk-papers block" aria-labelledby="papers-title">
        <div className="wrap">
          <div className="section-head row">
            <div>
              <h2 id="papers-title">Your practice papers</h2>
              <p className="lead">
                Full-length mocks, section sprints and daily practice from the
                test series.
              </p>
            </div>
            <Link className="btn btn-pen btn-sm" href="/exams/snap">
              View all papers &rarr;
            </Link>
          </div>
          <TestTable tests={tests} />
        </div>
      </section>

      <section className="tk-diff block" aria-labelledby="diff-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="diff-title">Built for SNAP, not a generic mock</h2>
            <p className="lead">
              Here is what you get instead of a typical free mock.
            </p>
          </div>
          <div className="diff-grid">
            {[
              [
                "Paper pattern",
                "60 Q, 60 min, 10/20/20/10",
                "Often borrowed from CAT",
              ],
              [
                "Ethics section",
                "10 questions from day one",
                "Missing or optional",
              ],
              [
                "Target time",
                "Per question, from the section clock",
                "Not shown",
              ],
              [
                "Time map",
                "Time sinks and marks per minute",
                "Total time only",
              ],
              [
                "What-if score",
                "Skipping wrong answers — marks gained",
                "Not offered",
              ],
              [
                "Guessing coach",
                "Expected value per unattempted question",
                "A generic tip",
              ],
              [
                "Mistake notebook",
                "Fills itself, then re-attempts wrong answers",
                "Manual notes",
              ],
              [
                "Three attempts",
                "Best-of-3 planner, 13/19/26 December",
                "One paper, no plan",
              ],
            ].map(([feature, ours, theirs]) => (
              <div key={feature} className="diff-card">
                <span className="diff-feature">{feature}</span>
                <span className="diff-ours">{ours}</span>
                <span className="diff-theirs">{theirs}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="tk-faq block faq" aria-labelledby="faq-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="faq-title">Questions students ask</h2>
          </div>
          <div className="faq-list">
            {[
              [
                "What is included in a mock?",
                "A timed paper, question palette, section navigation, saved answers, a result sheet and explanations for every question.",
              ],
              [
                "Is it really free?",
                "Yes. Take full mocks, save progress and review results with a free account.",
              ],
              [
                "Is this the real SNAP screen?",
                "It is an independent practice interface inspired by computer-based exams. Not the official SNAP application.",
              ],
              [
                "What if my internet drops mid-test?",
                "Saved answers reload when you resume. Pending changes are backed up on your device and retried when you reconnect.",
              ],
              [
                "How is my score calculated?",
                `${correctMark} for a right answer, ${wrongMark} for a wrong answer, zero for a question left.`,
              ],
              [
                "Will I see a percentile?",
                "Leaderboards include labeled demo participants and real students. Your rank among real students uses their latest submissions; equal scores share a rank. Percentiles use real students only.",
              ],
              [
                "Is TestKing linked to Symbiosis?",
                "No. TestKing is independent and is not affiliated with Symbiosis International (Deemed University).",
              ],
            ].map(([q, a]) => (
              <details key={q} className="faq-item">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="tk-cta block" aria-labelledby="cta-title">
        <div className="wrap cta-card">
          <div>
            <h2 id="cta-title">Ready to practise?</h2>
            <p>Take your first free SNAP 2026 mock — no sign-up required to start.</p>
          </div>
          <Link className="btn btn-pen btn-lg" href={startHref}>
            Start free mock
          </Link>
        </div>
      </section>
    </>
  );
}
