import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserIncorrectQuestions } from "@/lib/actions";
import NotebookQuiz from "@/components/NotebookQuiz";
import type { ReviewItem } from "@/components/ResultReview";

export const metadata = { title: "Mistake notebook" };
export default async function NotebookPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/notebook");
  const result = await getUserIncorrectQuestions();
  if (!result.ok) throw new Error(result.error || "Could not load your mistake notebook.");
  const items: ReviewItem[] = result.questions.map((item, index) => ({
    ...item.question,
    correct_index: item.correctIndex,
    number: index + 1,
    sectionName: item.sectionName,
    sectionSlug: item.sectionSlug,
    selectedIndex: item.selectedIndex,
    marked: false,
    attemptId: item.attemptId,
    timeMs: item.timeMs,
    slow: false,
  }));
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
            The questions you missed in your completed mocks.
            Retry them here or compile them into a timed personalized mock.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard">
          Your dashboard
        </Link>
      </div>
      {items.length ? (
        <>
          <div className="cta-row" style={{ marginBottom: 20 }}>
            <Link className="btn btn-pen" href="/personalized-mock/create">Create Personalized Mock</Link>
          </div>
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
