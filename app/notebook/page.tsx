import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { getUserIncorrectQuestions } from "@/lib/actions";
import NotebookQuiz from "@/components/NotebookQuiz";
import type { ReviewItem } from "@/components/ResultReview";

export const metadata = { title: "Mistake notebook" };
export default async function NotebookPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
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
    <div className="wrap page studio-notebook">
      <div className="page-head">
        <div>
          <h1>Mistake notebook</h1>
          <p>
            The questions you missed in your completed mocks.
            Retry them here or test the same concepts with new questions in a timed personalized mock.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard">
          Your dashboard
        </Link>
      </div>
      {items.length ? (
        <>
          <div className="studio-notebook-banner">
            <div><h2>A fresh question. The same concept.</h2><p>Check what you learned with a timed personalised mock.</p></div>
            <Link className="btn btn-pen" href="/personalized-mock/create">Practice these concepts</Link>
          </div>
          <p className="muted small" style={{ marginBottom: 20 }}>
            {items.length} question{items.length === 1 ? "" : "s"} to revisit.
            These practice choices do not change your original results.
          </p>
          <NotebookQuiz items={items} />
        </>
      ) : (
        <div className="empty">
          <h2>Your notebook is empty.</h2>
          <p>
            Complete a mock and your incorrect answers will appear here
            automatically.
          </p>
          <Link className="btn btn-pen" href="/exams">
            Choose a mock
          </Link>
        </div>
      )}
    </div>
  );
}
