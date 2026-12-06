import Link from "next/link";
import { getCatalog } from "@/lib/catalog";

// The header reads session cookies; the public catalog has its own shared cache.
export const dynamic = "force-dynamic";

const FEATURES = [
  {
    title: "Exam-focused",
    label: "The right paper for your goal",
    desc: "Choose full-length mocks, sectional tests, previous year papers or daily practice. Check each paper’s timing, sections and marking rules before you begin.",
  },
  {
    title: "Free",
    label: "No signup to start",
    desc: "Try Mock 1 as a guest. Create a free account to see your result and unlock every mock.",
  },
  {
    title: "Every Question",
    label: "Explained, with the trap",
    desc: "Concept, working, the common mistake the question was built to catch, and the fastest method for that topic.",
  },
  {
    title: "Zero",
    label: "Distractions in the runner",
    desc: "Question, options, timer and palette. No ads and no pop-ups while you attempt, on desktop or phone.",
  },
];


const WHY = [
  {
    title: "Rank",
    label: "Against every other aspirant",
    desc: "One leaderboard per mock, one entry per person, based on your latest attempt. Equal scores share a rank.",
  },
  {
    title: "Analysis",
    label: "Per mock, per section, per topic",
    desc: "Accuracy, attempt rate, time sinks, what-if score and marks per minute for every section and topic.",
  },
  {
    title: "Notebook",
    label: "Every mistake, re-attemptable",
    desc: "Wrong answers collect in one place. Rebuild them into a personalised mock and see what actually stuck.",
  },
  {
    title: "Planner",
    label: "Build a steady practice routine",
    desc: "Choose your next mock, review mistakes and practise weak concepts. Follow exam milestones in your calendar.",
  },
];

export default async function Home() {
  const {tests:papers} = await getCatalog();
  const tests=papers.filter(paper=>paper.status==="live");
  const startHref="/exams";
  const STATS=[{value:String(tests.length),label:"available practice papers"},{value:String(tests.reduce((n,paper)=>n+paper.total_questions,0)),label:"questions across these papers"},{value:"4",label:"ways to practise"},{value:"Free",label:"account and practice"}];

  return (
    <>
      {/* Hero Section */}
      <section className="tk-hero" aria-labelledby="hero-title">
        <div className="wrap">
          <div className="hero-grid">
            <div className="hero-content">
              <div className="hero-eyebrow">Free practice mocks</div>
              <h1 id="hero-title">
                Mock tests for your next big goal.
              </h1>
              <p className="hero-lede">
                Choose your exam and practise at your pace. Take full mocks,
                focus on a section or revisit previous year papers. Review your
                answers, understand your mistakes and build confidence.
              </p>
              <div className="hero-categories">
                {[["full","Full-length mocks"],["sprint","Sectional tests"],["pyq","Previous year papers"],["daily","Daily practice"]].map(([kind,label])=><Link key={kind} href={"/exams?type="+kind}>{label}</Link>)}
              </div>
              <div className="hero-actions">
                <Link className="btn btn-pen btn-lg" href={startHref}>
                  Start a free mock
                </Link>
                <Link className="btn btn-ghost btn-lg" href="/exams">
                  Explore all mocks
                </Link>
              </div>
              <p className="hero-footer">
                Full-length · Sectional · Previous year papers · Daily practice
              </p>
            </div>
            <div className="hero-preview">
              <div className="question-preview">
                <div className="qc-header">
                  <span className="qc-source">ILoveMocks · Practice preview</span>
                  <span className="qc-timer" id="qc-timer">40:48</span>
                </div>
                <div className="qc-question">
                  How much time (in seconds) will a 350 m long train running at a speed of 90 km/h take to cross a pole?
                </div>
                <div className="qc-options">
                  <label className="qc-option">
                    <input type="radio" name="qc-ans" />
                    <span>A</span>
                    <span>12 seconds</span>
                  </label>
                  <label className="qc-option">
                    <input type="radio" name="qc-ans" />
                    <span>B</span>
                    <span>10 seconds</span>
                  </label>
                  <label className="qc-option">
                    <input type="radio" name="qc-ans" />
                    <span>C</span>
                    <span>3.89</span>
                  </label>
                  <label className="qc-option">
                    <input type="radio" name="qc-ans" />
                    <span>D</span>
                    <span>14</span>
                  </label>
                </div>
                <div className="qc-actions">
                  <button className="btn btn-quiet btn-sm">AI hints</button>
                  <button className="btn btn-pen btn-sm">Submit exam</button>
                </div>
              </div>
              <p className="qc-footer">
                Attempt, mark for review, submit, read the AI explanation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="tk-stats block">
        <div className="wrap">
          <div className="stats-grid">
            {STATS.map((s) => (
              <div key={s.value} className="stat-card">
                <span className="stat-value">{s.value}</span>
                <span className="stat-label">{s.label}</span>
              </div>
            ))}
          </div>
          <p className="stats-note">
            Each paper has its own duration, sections and marking rules.
          </p>
        </div>
      </section>

      {/* AI Powered Learning Features */}
      <section className="tk-ai block" aria-labelledby="ai-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="ai-title">A complete practice routine, across exams</h2>
            <p className="lead">
              Find the right paper, practise with a timer and use your results
              to decide what to work on next.
            </p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((f) => (
              <article key={f.title} className="feature-card">
                <div className="ai-card-top">
                  <span className="ai-value">{f.title}</span>
                  <span className="ai-label">{f.label}</span>
                </div>
                <p className="ai-desc">{f.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* AI Explanations for Every Question */}
      <section className="tk-ai-exp block" aria-labelledby="aiexp-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="aiexp-title">Every answer explained</h2>
            <p className="lead">
              Not just the answer: the concept behind it, the step by step
              solution, and the common mistake that question was built to catch.
            </p>
          </div>
          <div className="aiexp-grid">
            <div className="aiexp-content">
              <div className="ai-checklist">
                <div className="ai-check">
                  <span className="check-mark">✓</span>
                  <span>The concept and formula behind the answer</span>
                </div>
                <div className="ai-check">
                  <span className="check-mark">✓</span>
                  <span>The working, step by step</span>
                </div>
                <div className="ai-check">
                  <span className="check-mark">✓</span>
                  <span>The common mistake, and how to avoid it</span>
                </div>
              </div>
              <div className="aiexp-actions">
                <Link className="btn btn-pen btn-sm" href="/incorrect-questions">
                  Open your mistake notebook →
                </Link>
              </div>
            </div>
            <div className="aiexp-preview">
              <div className="qc-card">
                <div className="qc-card-header">
                  <span className="qc-source">ILoveMocks · Practice preview</span>
                  <span className="qc-timer" id="qc-timer2">40:48</span>
                </div>
                <div className="qc-card-question">
                  An article is marked 40% above cost and sold at a 25% discount. Find the profit percentage.
                </div>
                <div className="qc-card-options">
                  <div className="qc-option selected">
                    <span className="qc-option-key">1</span>
                    <span className="qc-option-text">Mark up the cost</span>
                    <span className="qc-option-meta">₹100 becomes ₹140</span>
                  </div>
                  <div className="qc-option">
                    <span className="qc-option-key">2</span>
                    <span className="qc-option-text">Discount the marked price</span>
                    <span className="qc-option-meta">140 × 0.75 = ₹105, so 5% profit</span>
                  </div>
                </div>
                <div className="qc-card-footer">
                  <span className="qc-card-mistake">
                    Common mistake: subtracting 25 from 40 to get 15%.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Performance Analysis */}
      <section className="tk-ai-perf block" aria-labelledby="aiperf-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="aiperf-title">Performance Analysis</h2>
            <p className="lead">
              Section-wise scores, accuracy and timing tracked across attempts.
              See exactly where the clock went and which topics to revise first.
            </p>
          </div>
          <div className="ai-perf-grid">
            <div className="ai-perf-content">
              <div className="perf-checklist">
                <div className="perf-check">
                  <span className="check-mark">✓</span>
                  <span>Section-wise scores and trends</span>
                </div>
                <div className="perf-check">
                  <span className="check-mark">✓</span>
                  <span>Where your time goes, and how to speed up</span>
                </div>
                <div className="perf-check">
                  <span className="check-mark">✓</span>
                  <span>Mistake notebook: every wrong question, re-attemptable</span>
                </div>
              </div>
              <div className="perf-actions">
                <Link className="btn btn-pen btn-sm" href="/incorrect-questions">
                  Open your mistake notebook →
                </Link>
              </div>
            </div>
            <div className="ai-perf-preview">
              <div className="perf-card">
                <div className="perf-card-header">
                  <span className="perf-source">ILoveMocks · Practice preview</span>
                </div>
                <div className="perf-bars">
                  <div className="perf-bar-row">
                    <span className="perf-bar-label">English</span>
                    <div className="perf-bar-container">
                      <div className="perf-bar perf-bar-85" style={{ width: "85%" }}></div>
                    </div>
                    <span className="perf-bar-value">85%</span>
                  </div>
                  <div className="perf-bar-row">
                    <span className="perf-bar-label">Reasoning</span>
                    <div className="perf-bar-container">
                      <div className="perf-bar perf-bar-72" style={{ width: "72%" }}></div>
                    </div>
                    <span className="perf-bar-value">72%</span>
                  </div>
                  <div className="perf-bar-row">
                    <span className="perf-bar-label">Quant</span>
                    <div className="perf-bar-container">
                      <div className="perf-bar perf-bar-65" style={{ width: "65%" }}></div>
                    </div>
                    <span className="perf-bar-value">65%</span>
                  </div>
                </div>
                <div className="perf-insight">
                  <span className="perf-insight-badge">AI</span>
                  <span className="perf-insight-text">
                    <strong>Quant is the gap.</strong> Arithmetic and modern maths together are half the marks you lose.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Question */}
      <section className="tk-daily block" aria-labelledby="daily-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="daily-title">One question a day, with the trap explained</h2>
            <p className="lead">
              Build a daily practice habit, with the full solution, the fastest
              method and the trap most aspirants fall for.
            </p>
          </div>
          <div className="daily-grid">
            <div className="daily-content">
              <div className="daily-checklist">
                <div className="daily-check">
                  <span className="check-mark">✓</span>
                  <span>Rotates across English, Reasoning, Quant and Ethics</span>
                </div>
                <div className="daily-check">
                  <span className="check-mark">✓</span>
                  <span>Solution, speed method and the trap, on every question</span>
                </div>
                <div className="daily-check">
                  <span className="check-mark">✓</span>
                  <span>Or practise it properly in a full ILoveMocks mock</span>
                </div>
              </div>
              <div className="daily-actions">
                <Link className="btn btn-pen btn-sm" href="/exams">
                  See today&apos;s question →
                </Link>
              </div>
            </div>
            <div className="daily-preview">
              <div className="qc-card">
                <div className="qc-card-header">
                  <span className="qc-source">ILoveMocks · Daily question</span>
                  <span className="qc-sub-source">Quant</span>
                </div>
                <div className="qc-card-question">
                  An article is marked 40% above cost and sold at a 25% discount.
                  What is the profit percentage?
                </div>
                <div className="qc-card-options">
                  <label className="qc-option">
                    <input type="radio" name="daily-ans" />
                    <span>5%</span>
                  </label>
                  <label className="qc-option">
                    <input type="radio" name="daily-ans" />
                    <span>15%</span>
                  </label>
                  <label className="qc-option">
                    <input type="radio" name="daily-ans" />
                    <span>10%</span>
                  </label>
                  <label className="qc-option">
                    <input type="radio" name="daily-ans" />
                    <span>20%</span>
                  </label>
                </div>
                <div className="qc-card-footer">
                  <div className="qc-card-nav">
                    <button className="btn btn-quiet btn-sm">←</button>
                    <button className="btn btn-quiet btn-sm">→</button>
                  </div>
                  <div className="qc-card-swipe">Swipe for answer →</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose ILoveMocks */}
      <section className="tk-why block" aria-labelledby="why-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="why-title">Why aspirants choose ILoveMocks</h2>
          </div>
          <div className="why-grid">
            {WHY.map((f) => (
              <article key={f.title} className="why-card">
                <div className="why-value">{f.title}</div>
                <div className="why-label">{f.label}</div>
                <p className="why-desc">{f.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="tk-faq block faq" aria-labelledby="faq-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="faq-title">ILoveMocks FAQs</h2>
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
                "Is this an official exam website?",
                "No. This is an independent practice interface. Check the relevant exam authority’s website for official papers, rules and notices.",
              ],
              [
                "What if my internet drops mid-test?",
                "Saved answers reload when you resume. Pending changes are backed up on your device and retried when you reconnect.",
              ],
              [
                "How is my score calculated?",
                "Marking rules vary by exam and paper. Read the instructions before starting; your result shows the marks earned and any penalties.",
              ],
              [
                "Will I see a percentile?",
                "Yes. Your rank uses each student’s latest submission on that mock, and equal scores share a rank. The percentile estimate is calculated across everyone on the leaderboard.",
              ],
              [
                "Is ILoveMocks affiliated with exam authorities?",
                "No. ILoveMocks is independent and is not affiliated with any exam authority, college or government body.",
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
    </>
  );
}
