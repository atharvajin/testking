"use client";
import {hasFullCredit,hasQuestionMedia} from "@/lib/question-media";
import QuestionContent from "@/components/QuestionContent";
import { useState } from "react";
import type { ReviewItem } from "@/components/ResultReview";
import { sectionStyle } from "@/lib/presentation";
import AiExplain from "@/components/AiExplain";

export default function NotebookQuiz({ items }: { items: ReviewItem[] }) {
  return (
    <div className="nb-list">
      {items.filter(q=>!hasFullCredit(q.stem)).map((q, i) => (
        <NotebookCard key={q.attemptId + q.id} question={q} number={i + 1} />
      ))}
    </div>
  );
}
function NotebookCard({
  question: q,
  number,
}: {
  question: ReviewItem;
  number: number;
}) {
  const [choice, setChoice] = useState<number | null>(null);
  return (
    <article className="sheet nb-card">
      <div className="rev-meta">
        <span className={"chip sec-" + sectionStyle(q.sectionSlug).color}>
          {q.sectionName}
        </span>
        {q.topic && <span className="chip">{q.topic}</span>}
        <span className="chip">Question {number}</span>
      </div>
      <p className="ex-stem"><QuestionContent text={q.stem}/></p>
      <div className="ex-opts">
        {q.options.map((option, i) => (
          <button
            key={i}
            className={
              "opt" +
              (choice !== null && i === q.correct_index
                ? " is-correct"
                : choice === i
                  ? " is-wrong"
                  : "")
            }
            onClick={() => setChoice(i)}
            disabled={choice !== null}
          >
            <span className="key">{String.fromCharCode(65 + i)}</span>
            <span>{option}</span>
            {choice !== null && (i === q.correct_index || i === choice) && (
              <span className="tag">
                {i === q.correct_index ? "Correct" : "Your answer"}
              </span>
            )}
          </button>
        ))}
      </div>
      {choice !== null && (
        <>
          <div
            className={
              "verdict " +
              (choice === q.correct_index ? "is-right" : "is-wrong")
            }
            role="status"
          >
            <strong>
              {choice === q.correct_index
                ? "Right this time."
                : "Still tricky. Here’s the reasoning."}
            </strong>
            <p className="review-explanation">
              {q.explanation ||
                "The correct option is " +
                  String.fromCharCode(65 + q.correct_index) +
                  "."}
            </p>
          </div>
          <div className="rev-actions">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setChoice(null)}
            >
              Try again
            </button>
          </div>
          {hasQuestionMedia(q.stem) ? <p className="small muted">AI explanations are unavailable for original-paper images.</p> : <AiExplain attemptId={q.attemptId} questionId={q.id} />}
        </>
      )}
    </article>
  );
}
