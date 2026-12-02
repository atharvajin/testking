import Link from "next/link";
import { getExam, getSections, getTestsForExam } from "@/lib/queries";
import { ExamPattern, GuessTable } from "@/components/ExamPattern";
import { sectionStyle } from "@/lib/presentation";
import { guides } from "@/lib/guides";
export const metadata = { title: "SNAP practice guide" };
export default async function GuidePage() {
  const exam = await getExam("snap");
  const tests = exam ? await getTestsForExam(exam.id) : [];
  const first = tests.find((t) => t.status === "live");
  const sections = first ? await getSections(first.id) : [];
  const minutes = exam?.duration_minutes ?? 60;
  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>SNAP practice, set out plainly.</h1>
          <p>
            The paper, the marking and a sensible way to use your mocks. This
            guide describes the TestKing practice series; confirm official exam
            details on the SNAP website.
          </p>
        </div>
      </div>
      <div className="guide-grid">
        <nav className="toc" aria-label="On this page">
          {[
            ["paper", "The paper"],
            ["marking", "Marking and guessing"],
            ["topics", "What to practise"],
            ["order", "Your section order"],
            ["review", "After a mock"],
          ].map(([id, label]) => (
            <a href={"#" + id} key={id}>
              {label}
            </a>
          ))}
        </nav>
        <div>
          <section className="guide-sec" id="paper">
            <h2>The paper</h2>
            <ExamPattern sections={sections} notes={false} />
            <div className="prose space-top">
              <p>
                Every question has four options. There is one {minutes}-minute
                clock, with free navigation across sections. TestKing’s
                available paper blueprint is shown above.
              </p>
              <p>
                Start the timer only when you’re ready. The clock continues if
                you leave the page, and the database accepts answers only before
                the deadline.
              </p>
            </div>
          </section>
          <section className="guide-sec" id="marking">
            <h2>Marking and guessing</h2>
            <p className="muted" style={{ marginBottom: 16 }}>
              Correct: +{Number(exam?.correct_mark ?? 1)}. Wrong:{" "}
              {Number(exam?.wrong_mark ?? -0.25)}. Unattempted: zero. An
              answered question marked for review still counts.
            </p>
            <GuessTable
              correct={Number(exam?.correct_mark ?? 1)}
              wrong={Number(exam?.wrong_mark ?? -0.25)}
            />
            <p className="guess-note">
              Expected marks describe an average over many guesses. Elimination
              improves those odds; it is not a guarantee on an individual
              question.
            </p>
          </section>
          <section className="guide-sec" id="topics">
            <h2>What to practise</h2>
            <div className="paper-list">
              {sections.map((s) => (
                <section className="sheet pad" key={s.id}>
                  <h3>
                    {s.name}{" "}
                    <span className={"chip sec-" + sectionStyle(s.slug).color}>
                      {s.question_count} questions
                    </span>
                  </h3>
                  <p className="muted space-top">{sectionStyle(s.slug).note}</p>
                </section>
              ))}
            </div>
          </section>
          <section className="guide-sec" id="order">
            <h2>Find your section order.</h2>
            <div className="orders">
              <div className="sheet pad">
                <h3>Start with your strengths</h3>
                <p className="muted space-top">
                  Build confidence with a section you know well. Bank the
                  straightforward marks, then give the larger problems your
                  attention.
                </p>
              </div>
              <div className="sheet pad">
                <h3>Keep a second pass</h3>
                <p className="muted space-top">
                  Mark questions that need more time. Return after seeing the
                  whole paper, and keep a few minutes to check your choices.
                </p>
              </div>
            </div>
          </section>
          <section className="guide-sec" id="review">
            <h2>The work after the mock.</h2>
            <div className="prose">
              <p>
                Read the solutions for wrong and skipped questions. Ask whether
                you missed the concept, misread the wording or chose too
                quickly.
              </p>
              <p>
                Use the mistake notebook for another attempt at questions you
                missed. Take the next mock after reviewing the previous one.
              </p>
            </div>
            <div className="cta-row">
              <Link className="btn btn-pen" href="/exams/snap">
                Choose a mock
              </Link>
              <a
                className="btn btn-ghost"
                href="https://www.snaptest.org/"
                target="_blank"
                rel="noreferrer"
              >
                Official SNAP website
              </a>
            </div>
          </section>
        </div>
      </div>
      <section className="block">
        <h2>Go deeper</h2>
        <p className="lead">
          Short, focused pages on each part of the paper.
        </p>
        <div className="guide-links">
          {guides.map((g) => (
            <Link key={g.slug} href={"/guide/" + g.slug} className="guide-link">
              <b>{g.title}</b>
              <span className="muted small">{g.description}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
