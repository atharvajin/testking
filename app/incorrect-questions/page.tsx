"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getUserIncorrectQuestions,
  markQuestionMastered,
  createPersonalizedMock,
} from "@/lib/actions";

interface IncorrectQuestion {
  questionId: string;
  selectedIndex: number;
  correctIndex: number;
  wrongAt: string;
  testId: string;
  testName: string;
  question: {
    id: string;
    stem: string;
    options: string[];
    correctIndex: number;
    explanation: string | null;
    topic: string | null;
    difficulty: string | null;
    questionType: string | null;
    mainCategory: string | null;
    subTopic: string | null;
    trapDetails: string | null;
    examName: string | null;
  } | null;
}

export default function IncorrectQuestionsPage() {
  const [questions, setQuestions] = useState<IncorrectQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [masteredCount, setMasteredCount] = useState(0);
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true);
      const result = await getUserIncorrectQuestions();
      if (result.ok) {
        setQuestions(result.questions ?? []);
      } else {
        setError(result.error || "Failed to load questions");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load questions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const handleMastered = async (questionId: string) => {
    const result = await markQuestionMastered(questionId);
    if (result.ok) {
      setMasteredCount((c) => c + 1);
      setQuestions((prev) => prev.filter((q) => q.questionId !== questionId));
    } else {
      setError(result.error || "Failed to mark as mastered");
    }
  };

  const handleCreateMock = async () => {
    const questionIds = questions.map((q) => q.questionId);
    setCreating(true);
    try {
      const result = await createPersonalizedMock(
        questionIds,
        `Personalized Mock - ${new Date().toLocaleDateString()}`,
      );
      if (result.ok) {
        router.push(`/exam/take/${result.attemptId}`);
      } else {
        setError(result.error || "Failed to create personalized mock");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create mock");
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1>Incorrect Questions</h1>
            <p className="muted">Loading your incorrect questions...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1>Incorrect Questions</h1>
            <p className="muted">We couldn't load your incorrect questions.</p>
          </div>
        </div>
        <p className="notice error">{error}</p>
      </div>
    );
  }

  if (questions.length === 0) {
    const masteredMsg = masteredCount > 0
      ? ` You've mastered ${masteredCount} question${masteredCount === 1 ? "" : "s"}!`
      : "";
    return (
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1>Incorrect Questions</h1>
            <p className="muted">
              You haven't answered any questions incorrectly yet. Keep
              practising!{masteredMsg}
            </p>
          </div>
          <Link className="btn btn-pen" href="/exams/snap">
            Start a mock
          </Link>
        </div>
      </div>
    );
  }

  // Group by test
  const byTest = new Map<
    string,
    { name: string; questions: IncorrectQuestion[] }
  >();
  for (const q of questions) {
    const existing = byTest.get(q.testId);
    if (existing) {
      existing.questions.push(q);
    } else {
      byTest.set(q.testId, { name: q.testName, questions: [q] });
    }
  }

  const totalIncorrect = questions.length;
  const uniqueTests = byTest.size;

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Incorrect Questions</h1>
          <p className="muted">
            {totalIncorrect} question{totalIncorrect === 1 ? "" : "s"} you got
            wrong across {uniqueTests} test{uniqueTests === 1 ? "" : "s"}.{masteredCount > 0 ? ` You've mastered ${masteredCount}.` : ""}
            Review them and compile a personalized mock to test yourself again.
          </p>
          <div className="cta-row">
            <Link className="btn btn-pen" href="/personalized-mock/create">
              Create Personalized Mock
            </Link>
            <Link className="btn btn-ghost" href="/exams/snap">
              Start a new mock
            </Link>
          </div>
        </div>
      </div>

      <div className="incorrect-grid">
        {[...byTest.entries()].map(([testId, testData]) => (
          <section key={testId} className="incorrect-test-sheet">
            <div className="test-header">
              <h2>{testData.name}</h2>
              <span className="count-badge">
                {testData.questions.length} incorrect
              </span>
            </div>
            <div className="incorrect-list">
              {testData.questions.map((q) => (
                <article key={q.questionId} className="incorrect-item">
                  <div className="item-header">
                    {q.question?.topic && (
                      <span className="topic-chip">{q.question.topic}</span>
                    )}
                    {q.question?.difficulty && (
                      <span className="difficulty-chip">
                        {q.question.difficulty}
                      </span>
                    )}
                  </div>
                  <p className="item-stem">
                    {q.question?.stem || "Question not available"}
                  </p>
                  <div className="item-options">
                    {q.question?.options?.map((opt, i) => (
                      <div
                        key={i}
                        className={`option ${
                          i === q.selectedIndex ? "selected-wrong" : ""
                        } ${
                          i === q.correctIndex ? "correct-answer" : ""
                        }`}
                      >
                        <span className="option-letter">
                          {String.fromCharCode(65 + i)}
                        </span>
                        <span className="option-text">{opt}</span>
                        {i === q.selectedIndex && (
                          <span className="tag tag-wrong">Your answer</span>
                        )}
                        {i === q.correctIndex && (
                          <span className="tag tag-correct">Correct</span>
                        )}
                      </div>
                    ))}
                  </div>
                  {q.question?.explanation && (
                    <div className="item-explanation">
                      <span className="label">Explanation:</span>{" "}
                      {q.question.explanation}
                    </div>
                  )}
                  {q.question?.trapDetails && (
                    <div className="item-trap">
                      <span className="label">Trap:</span>{" "}
                      {q.question.trapDetails}
                    </div>
                  )}
                  <button
                    className="btn btn-ghost btn-sm master-btn"
                    onClick={() => handleMastered(q.questionId)}
                    disabled={creating}
                  >
                    I've mastered this
                  </button>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
