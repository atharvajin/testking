import Link from "next/link";
import { getExams, getSections, getTestsForExam } from "@/lib/queries";
import { ExamPattern, GuessTable } from "@/components/ExamPattern";
import TimedSample from "@/components/TimedSample";
import ScoreCard from "@/components/ScoreCard";
import TestTable from "@/components/TestTable";
import TestCountdown from "@/components/TestCountdown";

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
  const sampleSections = [
    { id: "ge", name: "English", total: 10, correct: 7, wrong: 2, score: 6.5 },
    {
      id: "lr",
      name: "Reasoning",
      total: 20,
      correct: 12,
      wrong: 5,
      score: 10.75,
    },
    {
      id: "qa",
      name: "Quant & DI",
      total: 20,
      correct: 12,
      wrong: 4,
      score: 11,
    },
    { id: "em", name: "Ethics", total: 10, correct: 7, wrong: 2, score: 6.5 },
  ];
  const faqs = [
    [
      "What is included in a mock?",
      "A timed paper, a question palette, section navigation, saved answers, a result sheet and explanations. The section blueprint below comes from the available test series.",
    ],
    [
      "Is it really free?",
      "Yes. Create a free account to take full mocks, save progress and review results. The sample question above needs no account.",
    ],
    [
      "Is this the real SNAP screen?",
      "It is an independent practice interface inspired by computer-based exams. It is not the official SNAP application.",
    ],
    [
      "What if my internet drops mid-test?",
      "Saved answers reload when you resume. Pending changes are backed up on your device and retried when you reconnect before the deadline. Check the save status before leaving.",
    ],
    [
      "How is my score calculated?",
      correctMark +
        " for a right answer, " +
        wrongMark +
        " for a wrong answer, and zero for a question you leave. Answered questions marked for review still count.",
    ],
    [
      "Will I see a percentile?",
      "Once 10 people have submitted the same mock you see an estimated percentile range, and after 100 attempts a rank. Until then you get your practice score, accuracy and section breakdown — no invented numbers.",
    ],
    [
      "Is TestKing linked to Symbiosis?",
      "No. TestKing is independent and is not affiliated with Symbiosis International (Deemed University).",
    ],
  ];
  return (
    <>
      <section className="booklet" aria-labelledby="hero-title">
        <div className="booklet-inner">
          <div className="hero-grid">
            <div>
              <h1 id="hero-title">
                SNAP gives you a minute a question. Practise exactly that.
              </h1>
              <p className="lede">
                Full-length mocks on the SNAP practice pattern, Ethics section
                included, in an exam-style screen, with clear results and
                explanations for every question. Every mock is free. Create an
                account to keep your progress.
              </p>
              <ul className="scheme" aria-label="Marking scheme">
                <li>
                  <span className="mark">+{correctMark}</span>for every right
                  answer
                </li>
                <li>
                  <span className="mark">
                    {wrongMark === -0.25 ? "−¼" : wrongMark}
                  </span>
                  for every wrong answer
                </li>
                <li>
                  <span className="mark">0</span>for every question you leave
                </li>
              </ul>
              <div className="cta-row">
                <Link className="btn btn-pen" href={startHref}>
                  Start free Mock 01
                </Link>
                <Link className="btn btn-ghost" href="/guide">
                  See how SNAP is set
                </Link>
              </div>
              <p className="dates-line">
                <b>Your practice desk:</b> {total} questions. {minutes} minutes.
                Unlimited attempts, with your previous results kept.
              </p>
              <TestCountdown compact />
            </div>
            <TimedSample startHref={startHref} />
          </div>
        </div>
      </section>
      <div className="wrap">
        <section className="block" aria-labelledby="pattern-title">
          <h2 id="pattern-title">How the practice paper is set</h2>
          <p className="lead">
            {sections.length} sections, one {minutes}-minute clock. Move between
            sections freely and choose the order that works for you.
          </p>
          <ExamPattern sections={sections} />
        </section>
        <section className="block" aria-labelledby="after-title">
          <h2 id="after-title">What you see after a mock</h2>
          <p className="lead">
            A result sheet that makes the marks clear, then a solution for every
            question. Find what you missed and make your next attempt count.
          </p>
          <div className="res-grid">
            <ScoreCard
              sample
              score={34.75}
              correct={38}
              wrong={13}
              skipped={9}
              sections={sampleSections}
            />
            <div className="sheet">
              <div className="insight">
                <h3>Every mark, accounted for</h3>
                <p className="figure">Right. Wrong. Left.</p>
                <p>
                  See your accuracy, attempted questions and marks awarded in
                  each section. No hidden scoring.
                </p>
              </div>
              <div className="insight">
                <h3>Understand the answer</h3>
                <p>
                  Review your choice beside the correct option, with the written
                  solution and an optional AI explanation.
                </p>
              </div>
              <div className="insight">
                <h3>Your next attempt starts here</h3>
                <p>
                  Use your mistake notebook to revisit questions you missed.
                  Retake a mock when you’re ready and compare your results.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section className="block" aria-labelledby="guess-title">
          <h2 id="guess-title">The guessing maths</h2>
          <p className="lead">
            A guess is worth its chance of being right times the reward, plus
            its chance of being wrong times the penalty. Ruling out an option
            changes the odds.
          </p>
          <GuessTable correct={correctMark} wrong={wrongMark} />
          <p className="guess-note">
            These are long-run averages, not guaranteed marks. Read the question
            and use what you know before guessing.
          </p>
        </section>
        <section className="block" aria-labelledby="papers-title">
          <h2 id="papers-title">Your practice papers</h2>
          <p className="lead">
            Full-length papers from the test series. Start a new mock, resume an
            attempt or come back to review your result.
          </p>
          <TestTable tests={tests} />
        </section>
        <section className="block" aria-labelledby="diff-title">
          <h2 id="diff-title">Built for SNAP, not a generic mock</h2>
          <p className="lead">
            Most free mocks stop at a score. Here is what you get instead.
          </p>
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th scope="col">What you get</th>
                  <th scope="col">TestKing</th>
                  <th scope="col">Typical free mock</th>
                </tr>
              </thead>
              <tbody>
                {[
                  [
                    "Paper pattern",
                    "60 questions, 60 minutes, 10/20/20/10, no sectional limits",
                    "Often borrowed from CAT",
                  ],
                  [
                    "Ethics section",
                    "10 questions from day one",
                    "Missing or optional",
                  ],
                  [
                    "Target time",
                    "Per question, set from the section clock",
                    "Not shown",
                  ],
                  [
                    "Where the clock went",
                    "Time map, time sinks and marks per minute",
                    "Total time only",
                  ],
                  [
                    "What-if score",
                    "What skipping your wrong answers would have scored",
                    "Not offered",
                  ],
                  [
                    "Guessing coach",
                    "Expected value on every unattempted question",
                    "A generic tip",
                  ],
                  [
                    "Mistake notebook",
                    "Fills itself from your wrong answers, then re-attempts them",
                    "Manual notes",
                  ],
                  [
                    "Three attempts",
                    "Best-of-3 planner around 13, 19 and 26 December",
                    "One paper, no plan",
                  ],
                  [
                    "Percentile",
                    "A labelled estimate range, never a fake rank",
                    "A confident number with no sample",
                  ],
                  [
                    "Cost",
                    "Free mocks, no card, no ads",
                    "Paywall after one paper",
                  ],
                  [
                    "Fastest method",
                    "One-line fastest way shown for every question in review",
                    "Answer only",
                  ],
                  [
                    "Start without sign-up",
                    "Begin a mock as a guest; claim your result later",
                    "Account required before you start",
                  ],
                ].map(([feature, ours, theirs]) => (
                  <tr key={feature}>
                    <td>{feature}</td>
                    <td>{ours}</td>
                    <td className="muted">{theirs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="block faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Questions students ask</h2>
          {faqs.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </div>
    </>
  );
}
