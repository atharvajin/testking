"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getUserIncorrectQuestions,
  createPersonalizedMock,
} from "@/lib/actions";

export default function CreatePersonalizedMockPage() {
  const [questions, setQuestions] = useState<any[]>([]);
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
      setError("No incorrect questions to compile.");
      return;
    }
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
            <h1>Create Personalized Mock</h1>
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
            <h1>Create Personalized Mock</h1>
            <p className="muted">We couldn't load your incorrect questions.</p>
          </div>
        </div>
        <p className="notice error">{error}</p>
        <Link className="btn btn-ghost" href="/incorrect-questions">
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
            This mock will compile {questions.length} question{
              questions.length === 1 ? "" : "s"
            } you previously answered incorrectly. Taking it again will help
            you verify you've mastered the concepts.
          </p>
        </div>
      </div>

      <section className="block">
        <h2>Questions in this mock</h2>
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
              {questions.map((q) => (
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
        <Link className="btn btn-ghost" href="/incorrect-questions">
          Back to review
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
