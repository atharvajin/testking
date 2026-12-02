import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AnswerRow, AttemptContent } from "@/lib/types";
import { UUID } from "@/lib/exam";
import { sectionStyle, expectedMark, signed } from "@/lib/presentation";
import ScoreCard from "@/components/ScoreCard";
import ResultReview from "@/components/ResultReview";
import type { ReviewItem } from "@/components/ResultReview";

export default async function ResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ unsaved?: string }>;
}) {
  const { attemptId } = await params;
  if (!UUID.test(attemptId)) notFound();
  const { unsaved } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: attempt, error } = await supabase
    .from("attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error("Could not load your result.");
  if (!attempt) notFound();
  if (attempt.status !== "submitted") redirect("/exam/take/" + attemptId);
  const [contentResult, answerResult] = await Promise.all([
    supabase.rpc("get_exam_content", { p_attempt_id: attemptId }),
    supabase
      .from("attempt_answers")
      .select("question_id,selected_index,marked,visited")
      .eq("attempt_id", attemptId),
  ]);
  if (contentResult.error || answerResult.error || !contentResult.data)
    throw new Error("Could not load your question review.");
  const content = contentResult.data as AttemptContent;
  const answers = new Map(
    (answerResult.data as AnswerRow[]).map((a) => [a.question_id, a]),
  );
  let number = 0;
  const items: ReviewItem[] = content.sections.flatMap((s) =>
    [...s.questions]
      .sort((a, b) => a.position - b.position)
      .map((q) => ({
        ...q,
        number: ++number,
        sectionName: s.name,
        sectionSlug: s.slug,
        selectedIndex: answers.get(q.id)?.selected_index ?? null,
        marked: answers.get(q.id)?.marked ?? false,
        attemptId,
      })),
  );
  const correctMark = Number(attempt.correct_mark);
  const wrongMark = Number(attempt.wrong_mark);
  const sections = content.sections.map((s) => {
    const rows = items.filter((q) => q.sectionName === s.name);
    const correct = rows.filter(
      (q) => q.selectedIndex === q.correct_index,
    ).length;
    const wrong = rows.filter(
      (q) => q.selectedIndex !== null && q.selectedIndex !== q.correct_index,
    ).length;
    return {
      id: s.id,
      name: sectionStyle(s.slug).short,
      total: rows.length,
      correct,
      wrong,
      score: correct * correctMark + wrong * wrongMark,
    };
  });
  const correct = Number(attempt.correct_count ?? 0);
  const wrong = Number(attempt.wrong_count ?? 0);
  const skipped = Number(attempt.unattempted_count ?? 0);
  const weakest = [...sections].sort(
    (a, b) => a.score / (a.total || 1) - b.score / (b.total || 1),
  )[0];
  return (
    <div className="wrap page">
      {unsaved === "1" && (
        <p className="notice error" role="alert" style={{ marginBottom: 24 }}>
          Some changes reached the server after time expired. Only answers saved
          before the deadline were scored.
        </p>
      )}
      <div className="page-head">
        <div>
          <h1>{content.test_name}: your result</h1>
          <p>
            Submitted{" "}
            {new Date(attempt.submitted_at).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Kolkata",
            })}
            . Every mark, and the working behind it.
          </p>
        </div>
        <div className="row">
          <a className="btn btn-pen" href="#solutions">
            Review solutions
          </a>
          <Link className="btn btn-ghost" href={"/tests/" + content.test_slug}>
            Retake
          </Link>
        </div>
      </div>
      <div className="res-grid">
        <ScoreCard
          score={Number(attempt.score ?? 0)}
          correct={correct}
          wrong={wrong}
          skipped={skipped}
          sections={sections}
          correctMark={correctMark}
        />
        <section className="sheet" aria-label="Result insights">
          <div className="insight">
            <h3>Start with the mistakes.</h3>
            <p className="figure">{wrong} to understand</p>
            <p>
              Read the reasoning for each incorrect answer. Then retry those
              questions in your mistake notebook.
            </p>
            <Link className="btn btn-quiet btn-sm space-top" href="/notebook">
              Open notebook
            </Link>
          </div>
          <div className="insight">
            <h3>
              {skipped
                ? "The guessing maths, on your paper"
                : "You saw the whole paper."}
            </h3>
            {skipped ? (
              <>
                <p className="figure">
                  {signed(skipped * expectedMark(3, correctMark, wrongMark))}{" "}
                  expected marks
                </p>
                <p>
                  You left {skipped} questions. If you could rule out one of
                  four options on each, their expected value would be{" "}
                  {signed(skipped * expectedMark(3, correctMark, wrongMark))}{" "}
                  marks. That is an average, not a guaranteed result.
                </p>
              </>
            ) : (
              <p>
                You answered every question. Review the incorrect ones for a
                concept or reading error before attempting more.
              </p>
            )}
          </div>
          {weakest && (
            <div className="insight">
              <h3>Your next revision priority</h3>
              <p className="figure">{weakest.name}</p>
              <p>
                Your lowest share of available marks was here. Review its
                solutions before your next full mock.
              </p>
            </div>
          )}
        </section>
      </div>
      <ResultReview items={items} />
      <div className="nudge">
        <div>
          <b>One good review beats another rushed mock.</b>
          <p className="muted small">
            Come back to your dashboard when you’re ready for the next paper.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard">
          Your dashboard
        </Link>
      </div>
    </div>
  );
}
