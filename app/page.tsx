import Link from "next/link";
import { getCatalog } from "@/lib/catalog";

// The header reads session cookies; the public catalog has its own shared cache.
export const dynamic = "force-dynamic";

const FEATURES = [
  {
    title: "Exam-focused",
    label: "The right paper for your goal",
    desc: "Full-length mocks, sectional tests, previous year papers or daily practice. Check timing, sections and marking rules before you begin.",
  },
  {
    title: "Free to start",
    label: "No signup required",
    desc: "Try Mock 1 as a guest. Create a free account to see your result and unlock every mock.",
  },
  {
    title: "Every answer explained",
    label: "Concept, trap, fastest method",
    desc: "See the concept, the working, the mistake the question was built to catch, and the quickest route for that topic.",
  },
  {
    title: "Zero distractions",
    label: "Only the runner",
    desc: "Question, options, timer and palette. No ads and no pop-ups while you attempt, on desktop or phone.",
  },
];

const WHY = [
  {
    title: "Rank against everyone",
    label: "One leaderboard per mock",
    desc: "One entry per person on their latest attempt. Equal scores share a rank.",
  },
  {
    title: "Analysis per section",
    label: "Mock, section, topic",
    desc: "Accuracy, attempt rate, time sinks, what-if score and marks per minute.",
  },
  {
    title: "Mistake notebook",
    label: "Re-attempt every wrong answer",
    desc: "Wrong answers collect in one place. Rebuild them into a personalised mock.",
  },
  {
    title: "Planner",
    label: "A steady practice routine",
    desc: "Decide your next mock, review mistakes and practise the weak concepts.",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Pick your mock",
    desc: "Full-length, sectional, previous year or daily practice. Choose your paper.",
  },
  {
    num: "02",
    title: "Attempt under time",
    desc: "Timer, palette and section navigation, just like exam day.",
  },
  {
    num: "03",
    title: "Review every answer",
    desc: "Concept, trap and fastest method explained for each question.",
  },
  {
    num: "04",
    title: "Fix your weak spots",
    desc: "Move mistakes to your notebook and retest until they stick.",
  },
];

const FAQS = [
  [
    "What is included in a mock?",
    "A timed paper, question palette, section navigation, saved answers, a result sheet and explanations for every question.",
  ],
  [
    "Is it really free?",
    "Yes. Take full mocks, save progress and review results with a free account.",
  ],
  [
    "Is this an official exam website?",
    "No. This is an independent practice interface. Check the relevant exam authority's website for official papers, rules and notices.",
  ],
  [
    "What if my internet drops mid-test?",
    "Saved answers reload when you resume. Pending changes are backed up on your device and retried when you reconnect.",
  ],
  [
    "Will I see a percentile?",
    "Yes. Your rank uses each student's latest submission on that mock, and equal scores share a rank. The percentile estimate is calculated across everyone on the leaderboard.",
  ],
  [
    "Is ILoveMocks affiliated with exam authorities?",
    "No. ILoveMocks is independent and is not affiliated with any exam authority, college or government body.",
  ],
];

export default async function Home() {
  const { tests: papers } = await getCatalog();
  const tests = papers.filter((paper) => paper.status === "live");
  const startHref = "/exams";
  const stats = [
    { value: String(tests.length), label: "practice papers", tone: "" },
    {
      value: String(tests.reduce((n, p) => n + p.total_questions, 0)),
      label: "questions inside them",
      tone: "stat-card--green",
    },
    { value: "4", label: "ways to practise", tone: "stat-card--amber" },
    { value: "Free", label: "account and practice", tone: "stat-card--violet" },
  ];

  return (
    <>
      {/* ============ HERO ============ */}
      <section className="tk-hero" aria-labelledby="hero-title">
        <div className="wrap">
          <div className="hero-grid">
            <div className="hero-content">
              <p className="hero-eyebrow">Free practice mocks</p>
              <h1 id="hero-title">
                Mock tests for your{" "}
                <span className="hero-accent">next big goal.</span>
              </h1>
              <p className="hero-lede">
                Choose your exam and practise at your pace. Take a full mock,
                focus on one section, or revisit a previous year paper, then read
                why every answer was right or wrong.
              </p>

              <div className="hero-categories">
                {[
                  ["full", "Full-length"],
                  ["sprint", "Sectional"],
                  ["pyq", "Previous year"],
                  ["daily", "Daily practice"],
                ].map(([kind, label]) => (
                  <Link key={kind} href={"/exams?type=" + kind} className="chip">
                    {label}
                  </Link>
                ))}
              </div>

              <div className="hero-actions">
                <Link className="btn btn-pen btn-lg" href={startHref}>
                  Start a free mock <span aria-hidden="true">→</span>
                </Link>
                <Link className="btn btn-ghost btn-lg" href="/exams">
                  Explore all mocks
                </Link>
              </div>

              <p className="hero-meta">SNAP / CAT / Banking / SSC</p>
            </div>

            <div className="hero-preview" aria-hidden="true">
              <div className="qc-stamp">
                Practice
                <br />
                mode
              </div>
              <div className="question-card">
                <div className="qc-header">
                  <span className="qc-source">Question 14 / 60</span>
                  <span className="qc-timer">40:48</span>
                </div>
                <p className="qc-question">
                  How long will a 350 m train running at 90 km/h take to cross a
                  pole?
                </p>
                <div className="qc-options">
                  {[
                    ["A", "12 seconds"],
                    ["B", "10 seconds"],
                    ["C", "14 seconds"],
                    ["D", "16 seconds"],
                  ].map(([key, text]) => (
                    <div
                      key={key}
                      className={"qc-option" + (key === "C" ? " is-picked" : "")}
                    >
                      <span className="qc-option-key">{key}</span>
                      <span>{text}</span>
                    </div>
                  ))}
                </div>
                <div className="qc-actions">
                  <span className="btn btn-quiet btn-sm">Mark for review</span>
                  <span className="btn btn-pen btn-sm">Save &amp; next</span>
                </div>
              </div>
              <p className="qc-footer">Attempt / mark / submit / read the explanation</p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ STAT BAND ============ */}
      <section className="tk-stats" aria-labelledby="stats-title">
        <div className="wrap">
          <h2 id="stats-title" className="sr-only">
            At a glance
          </h2>
          <div className="stats-grid">
            {stats.map((s) => (
              <div key={s.label} className={"stat-card " + s.tone}>
                <span className="stat-value">{s.value}</span>
                <span className="stat-label">{s.label}</span>
              </div>
            ))}
          </div>
          <p className="stats-note">
            Every paper carries its own duration, sections and marking rules.
          </p>
        </div>
      </section>

      {/* ============ FEATURES ============ */}
      <section className="tk-features" aria-labelledby="features-title">
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">Why it works</p>
            <h2 id="features-title" className="ruled">
              A complete practice routine
            </h2>
            <p className="lead">
              Find the right paper, attempt it under a timer, and use the result
              to decide what to work on next.
            </p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((f, i) => (
              <article key={f.title} className="feature-card">
                <span className="feature-index">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="feature-title">{f.title}</span>
                <span className="feature-label">{f.label}</span>
                <p className="feature-desc">{f.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ HOW IT WORKS ============ */}
      <section className="tk-how" aria-labelledby="how-title">
        <div className="wrap">
          <div className="how-grid">
            <div className="how-aside">
              <p className="eyebrow">The loop</p>
              <h2 id="how-title">Four steps from a paper to a plan.</h2>
              <p>
                Every attempt feeds the next one. Score, section split and the
                questions you missed all come back as a study plan.
              </p>
            </div>
            <div className="steps-list">
              {STEPS.map((s) => (
                <article key={s.num} className="step-card">
                  <div className="step-num">{s.num}</div>
                  <div className="step-body">
                    <h3>{s.title}</h3>
                    <p>{s.desc}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============ WHY ============ */}
      <section className="tk-why" aria-labelledby="why-title">
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">Beyond the score</p>
            <h2 id="why-title" className="ruled">
              Why aspirants choose ILoveMocks
            </h2>
          </div>
          <div className="why-grid">
            {WHY.map((f) => (
              <article key={f.title} className="why-card">
                <span className="why-title">{f.title}</span>
                <span className="why-label">{f.label}</span>
                <p className="why-desc">{f.desc}</p>
                <Link className="why-link" href={startHref}>
                  See how →
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ FAQ ============ */}
      <section className="tk-faq" aria-labelledby="faq-title">
        <div className="wrap">
          <div className="faq-grid">
            <div>
              <p className="eyebrow">FAQs</p>
              <h2 id="faq-title">Questions, answered.</h2>
            </div>
            <div className="faq-list">
              {FAQS.map(([q, a]) => (
                <details key={q} className="faq-item">
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============ CTA ============ */}
      <section className="tk-cta">
        <div className="wrap">
          <div className="cta-card">
            <div>
              <h2>Your next mock is waiting.</h2>
              <p>
                Start in seconds. No signup needed to begin. Pick a paper and the
                timer does the rest.
              </p>
            </div>
            <div className="cta-actions">
              <Link className="btn btn-pen btn-lg" href={startHref}>
                Start free <span aria-hidden="true">→</span>
              </Link>
              <span className="cta-note">No signup to begin</span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
