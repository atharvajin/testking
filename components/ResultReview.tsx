"use client";
import {hasFullCredit,hasQuestionMedia,reviewOutcome} from "@/lib/question-media";
import QuestionContent from "@/components/QuestionContent";
import { useState } from "react";
import AiExplain from "@/components/AiExplain";
import { sectionStyle } from "@/lib/presentation";
import { formatDuration } from "@/lib/analytics";
import { reportError } from "@/lib/actions";
import type { ReviewQuestion } from "@/lib/types";

export type ReviewItem = ReviewQuestion & {
  number: number;
  sectionName: string;
  sectionSlug: string;
  selectedIndex: number | null;
  marked: boolean;
  attemptId: string;
  timeMs: number;
  slow: boolean;
  averageTimeMs?: number | null;
  timingSamples?: number;
};
type Filter = "all" | "wrong" | "correct" | "skipped" | "marked" | "slow";
function outcome(q: ReviewItem) {
  return reviewOutcome(q);
}

export default function ResultReview({ items }: { items: ReviewItem[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [current, setCurrent] = useState(items[0]?.number ?? 1);
  const matches = (q: ReviewItem, f: Filter) =>
    f === "all" ||
    (f === "marked" ? q.marked : f === "slow" ? q.slow : outcome(q) === f);
  const filtered = items.filter((q) => matches(q, filter));
  const question = filtered.find((q) => q.number === current) ?? filtered[0];
  const index = question ? filtered.indexOf(question) : 0;
  const chooseFilter = (next: Filter) => {
    setFilter(next);
    setCurrent(items.find((q) => matches(q, next))?.number ?? 1);
  };
  return (
    <section
      className="block"
      id="solutions"
      style={{ scrollMarginTop: 96 }}
      aria-labelledby="solutions-title"
    >
      <h2 id="solutions-title">Review your solutions</h2>
      <p className="lead">
        Your answer, the correct option and the reasoning. Choose a question or
        focus on the ones you missed.
      </p>
      <div className="rev">
        <aside
          className="rev-nav sheet pad"
          aria-label="Question review navigation"
        >
          <div className="filters">
            {(
              [
                ["all", "All"],
                ["wrong", "Wrong"],
                ["skipped", "Left"],
                ["correct", "Right"],
                ["marked", "Marked"],
                ["slow", "Slow"],
              ] as [Filter, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                aria-pressed={filter === value}
                onClick={() => chooseFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="review-count">
            {filtered.length} question{filtered.length === 1 ? "" : "s"} in this
            view
          </p>
          <div className="rev-grid">
            {items.map((q) => (
              <button
                key={q.number}
                onClick={() => {
                  setFilter("all");
                  setCurrent(q.number);
                }}
                className={
                  "rq " +
                  (outcome(q) === "correct"
                    ? "o-right"
                    : outcome(q) === "wrong"
                      ? "o-wrong"
                      : "") +
                  (question?.number === q.number ? " is-cur" : "") +
                  (!matches(q, filter) ? " dim" : "")
                }
                aria-label={"Question " + q.number + ", " + outcome(q)}
                aria-current={
                  question?.number === q.number ? "step" : undefined
                }
              >
                {q.number}
              </button>
            ))}
          </div>
          <p className="review-count">
            Green: right · Red: wrong · Plain: left
          </p>
        </aside>
        {question ? (
          <article
            className="sheet pad"
            aria-label={"Solution for question " + question.number}
          >
            <div className="rev-meta">
              <span
                className={
                  "chip sec-" + sectionStyle(question.sectionSlug).color
                }
              >
                {question.sectionName}
              </span>
              {question.topic && <span className="chip">{question.topic}</span>}
              <span className="chip">{question.difficulty}</span>
              <span
                className={
                  "chip " +
                  (outcome(question) === "correct"
                    ? "ok"
                    : outcome(question) === "wrong"
                      ? "bad"
                      : "")
                }
              >
                {hasFullCredit(question.stem) ? "Full credit awarded" : outcome(question) === "correct"
                  ? "Correct"
                  : outcome(question) === "wrong"
                    ? "Incorrect"
                    : "Unattempted"}
              </span>
              {question.marked && <span className="chip">Marked</span>}
              {question.timeMs > 0 && (
                <span className={"chip" + (question.slow ? " bad" : "")}>
                  {formatDuration(question.timeMs / 1000)}
                  {question.slow ? " · slow" : ""}
                </span>
              )}
            </div>
            <h3 className="section-title">Question {question.number}</h3>
            <div className="question-timing" aria-label="Question timing comparison">
              <span>Your time: <b>{question.timeMs > 0 ? formatDuration(question.timeMs / 1000) : "Not recorded"}</b></span>
              <span>Average correct solve: <b>{question.averageTimeMs != null ? formatDuration(question.averageTimeMs / 1000) : "No recorded data yet"}</b>
                {question.averageTimeMs != null && <> ({question.timingSamples} {question.timingSamples === 1 ? "student" : "students"})</>}
              </span>
            </div>
            <p className="ex-stem review-stem"><QuestionContent text={question.stem}/></p>
            <div className="ex-opts">
              {question.options.map((option, i) => (
                <div
                  key={i}
                  className={
                    "opt" +
                    (!hasFullCredit(question.stem) && i === question.correct_index
                      ? " is-correct"
                      : !hasFullCredit(question.stem) && i === question.selectedIndex
                        ? " is-wrong"
                        : "")
                  }
                >
                  <span className="key">{String.fromCharCode(65 + i)}</span>
                  <span>{option}</span>
                  {(!hasFullCredit(question.stem) && i === question.correct_index ||
                    i === question.selectedIndex) && (
                    <span className="tag">
                      {!hasFullCredit(question.stem) && i === question.correct_index ? "Correct" : "Your answer"}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {question.explanation && (
              <div className="sol-fast">
                <h3>The reasoning</h3>
                <p className="review-explanation">{question.explanation}</p>
              </div>
            )}
            {question.fastest_method && (
              <div className="sol-fast">
                <h3>Fastest method</h3>
                <p className="review-explanation">{question.fastest_method}</p>
              </div>
            )}
            {hasQuestionMedia(question.stem) ? <p className="small muted">AI explanations are unavailable for original-paper images.</p> : <AiExplain
              key={question.id}
              attemptId={question.attemptId}
              questionId={question.id}
            />}
            <ReportError
              key={"report-" + question.id}
              attemptId={question.attemptId}
              questionId={question.id}
            />
            <div className="rev-actions">
              <button
                className="btn btn-ghost btn-sm"
                disabled={index === 0}
                onClick={() => setCurrent(filtered[index - 1].number)}
              >
                Previous
              </button>
              <button
                className="btn btn-ghost btn-sm"
                disabled={index === filtered.length - 1}
                onClick={() => setCurrent(filtered[index + 1].number)}
              >
                Next
              </button>
              <span className="muted small">
                {index + 1} of {filtered.length}
              </span>
            </div>
          </article>
        ) : (
          <div className="empty">
            <h3>No questions in this view.</h3>
            <p>Choose another filter to review your paper.</p>
            <button
              className="btn btn-ghost"
              onClick={() => chooseFilter("all")}
            >
              Show all questions
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function ReportError({
  attemptId,
  questionId,
}: {
  attemptId: string;
  questionId: string;
}) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("wrong_answer");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  if (!open)
    return (
      <button className="btn btn-quiet btn-sm" onClick={() => setOpen(true)}>
        Report an error
      </button>
    );
  if (state === "done")
    return (
      <p className="notice success" role="status">
        Thank you for reporting this issue. Our team is reviewing it and will work
        towards resolving it within 24 hours.
      </p>
    );
  return (
    <form
      className="report-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        const result = await reportError(attemptId, questionId, category, message);
        setState(result.ok ? "done" : "error");
      }}
    >
      <div className="field">
        <label htmlFor={"report-" + questionId}>What looks wrong?</label>
        <select
          id={"report-" + questionId}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="wrong_answer">The answer key is wrong</option>
          <option value="typo">A typo or broken option</option>
          <option value="explanation">The explanation is unclear</option>
          <option value="other">Something else</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor={"report-note-" + questionId}>Description (required)</label>
        <textarea
          id={"report-note-" + questionId}
          rows={3}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
        />
        {!message.trim() && state === "idle" && (
          <p className="muted small" style={{ color: "var(--red)" }}>
            Please describe the issue.
          </p>
        )}
      </div>
      {state === "error" && (
        <p className="notice error" role="alert">
          Could not send the report. Please try again.
        </p>
      )}
      <div className="cta-row">
        <button
          className="btn btn-pen btn-sm"
          disabled={state === "busy" || !message.trim()}
        >
          {state === "busy" ? "Sending…" : "Send report"}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setOpen(false)}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
