"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getUserIncorrectQuestions,
  createPersonalizedMock,
} from "@/lib/actions";

import type { IncorrectQuestion } from "@/lib/types";

export default function CreatePersonalizedMockPage() {
  const [questions, setQuestions] = useState<IncorrectQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  useEffect(() => {
    loadQuestions();
  }, []);

  async function loadQuestions() {
    try {
      setLoading(true);
      setError(null);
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
  }

  const handleCreate = async () => {
    if (questions.length === 0) {
      setError("No Notebook mistakes to base a mock on.");
      return;
    }
    const questionIds = questions.slice(0, 500).map((q) => q.questionId);
    if (creating) return;
    setCreating(true);
    setError(null);
    try {
      const result = await createPersonalizedMock(
        questionIds,
        `Personalized Mock - ${new Date().toLocaleDateString()}`,
      );
      if (result.ok) {
        const res = result as { attemptId: string };
        router.push(`/exam/take/${res.attemptId}`);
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
            <h1>Create Personalized Mock</h1>
            <p className="muted">Finding concepts from your Notebook...</p>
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
            <h1>Create Personalized Mock</h1>
            <p className="muted">Your personalized mock could not be prepared.</p>
          </div>
        </div>
        <p className="notice error" role="alert">{error}</p>
        <button className="btn btn-pen" onClick={loadQuestions}>Try again</button>
        <Link className="btn btn-ghost" href="/notebook">
          Back
        </Link>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1>Create Personalized Mock</h1>
            <p className="muted">
              You don't have any incorrect questions yet. Take a mock first,
              then come back here to review your mistakes.
            </p>
          </div>
          <Link className="btn btn-pen" href="/exams/snap">
            Start a mock
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Create Personalized Mock</h1>
          <p className="muted">
            This mock will contain {Math.min(questions.length, 500)} question{
              questions.length === 1 ? "" : "s"
            } on the same concepts as your Notebook mistakes. These will be different questions you have not seen before.
          </p>
        </div>
      </div>

      {questions.length > 500 && <p className="notice">This mock uses your 500 most recent unique mistakes to choose new questions.</p>}
      <p className="muted">You have {Math.max(10, Math.ceil(Math.min(questions.length, 500) * 0.8))} minutes. Correct answers earn 1 mark; wrong answers cost 0.25. You can submit at any time.</p>
      <section className="block">
        <h2>Mistakes guiding this mock</h2>
        <div className="table-wrap">
          <table className="data stack">
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">Question</th>
                <th scope="col">Topic</th>
                <th scope="col">Difficulty</th>
              </tr>
            </thead>
            <tbody>
              {questions.slice(0, 500).map((q) => (
                <tr key={q.questionId}>
                  <td>{q.testName}</td>
                  <td>{q.question?.stem || "Question not available"}</td>
                  <td>{q.question?.topic || "General"}</td>
                  <td>{q.question?.difficulty || "medium"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="cta-row" style={{ marginTop: 32 }}>
        <Link className="btn btn-ghost" href="/notebook">
          Back to Notebook
        </Link>
        <button
          className="btn btn-pen"
          onClick={handleCreate}
          disabled={creating}
        >
          {creating ? "Creating mock…" : "Create and Start Mock"}
        </button>
      </div>
    </div>
  );
}
