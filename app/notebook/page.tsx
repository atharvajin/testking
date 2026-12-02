import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAttemptsForUser } from "@/lib/queries";
import NotebookQuiz from "@/components/NotebookQuiz";
import type { ReviewItem } from "@/components/ResultReview";
import type { AnswerRow, AttemptContent } from "@/lib/types";

export const metadata = { title: "Mistake notebook" };
export default async function NotebookPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/notebook");
  const attempts = (await getAttemptsForUser())
    .filter((a) => a.status === "submitted")
    .slice(0, 20);
  const groups = await Promise.all(
    attempts.map(async (a) => {
      const [contentResult, answerResult] = await Promise.all([
        supabase.rpc("get_exam_content", { p_attempt_id: a.id }),
        supabase
          .from("attempt_answers")
          .select("question_id,selected_index,marked,visited,time_ms")
          .eq("attempt_id", a.id),
      ]);
      if (contentResult.error || answerResult.error)
        throw new Error("Could not load your mistake notebook.");
      const content = contentResult.data as AttemptContent;
      const answers = new Map(
        (answerResult.data as AnswerRow[]).map((row) => [row.question_id, row]),
      );
      return content.sections.flatMap((s) =>
        s.questions
          .filter(Boolean)
          .filter((q) => {
            const answer = answers.get(q.id);
            return (
              answer?.selected_index !== null &&
              answer?.selected_index !== undefined &&
              answer.selected_index !== q.correct_index
            );
          })
          .map((q) => ({
            ...q,
            number: 0,
            sectionName: s.name,
            sectionSlug: s.slug,
            selectedIndex: answers.get(q.id)?.selected_index ?? null,
            marked: answers.get(q.id)?.marked ?? false,
            attemptId: a.id,
            timeMs: Number(answers.get(q.id)?.time_ms ?? 0),
            slow: false,
          })),
      );
    }),
  );
  const seen = new Set<string>();
  const items: ReviewItem[] = groups.flat().filter((q) => {
    const key = q.id + "|" + q.stem;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Mistake notebook</h1>
          <p>
            The questions you missed in your 20 most recent completed mocks.
            Retry them before starting another paper.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard">
          Your dashboard
        </Link>
      </div>
      {items.length ? (
        <>
          <p className="muted small" style={{ marginBottom: 20 }}>
            {items.length} question{items.length === 1 ? "" : "s"} to revisit.
            These practice choices do not change your original results.
          </p>
          <NotebookQuiz items={items} />
        </>
      ) : (
        <div className="empty">
          <h3>Your notebook is empty.</h3>
          <p>
            Complete a mock and your incorrect answers will appear here
            automatically.
          </p>
          <Link className="btn btn-pen" href="/exams/snap">
            Choose a mock
          </Link>
        </div>
      )}
    </div>
  );
}
