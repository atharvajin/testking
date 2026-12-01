import { notFound, redirect } from "next/navigation";
import TestRunner from "@/components/TestRunner";
import { createClient } from "@/lib/supabase/server";
import type { AnswerRow, RunnerQuestion } from "@/lib/types";

type DbSection = {
  id: string;
  name: string;
  slug: string;
  question_count: number;
  sort_order: number;
  questions: (RunnerQuestion & { correct_index?: number })[];
};

export default async function TakePage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, test_id, status, started_at, tests(name, duration_minutes)")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!attempt) notFound();
  if (attempt.status === "submitted") redirect(`/results/${attemptId}`);

  const test = attempt.tests as unknown as { name: string; duration_minutes: number };

  const { data: sectionRows } = await supabase
    .from("sections")
    .select("id, name, slug, question_count, sort_order, questions(id, position, stem, options, topic, difficulty)")
    .eq("test_id", attempt.test_id)
    .order("sort_order");

  const { data: answerRows } = await supabase
    .from("attempt_answers")
    .select("question_id, selected_index, marked, visited")
    .eq("attempt_id", attemptId);

  const sections = ((sectionRows ?? []) as unknown as DbSection[]).map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    questions: [...(s.questions ?? [])].sort((a, b) => a.position - b.position),
  }));

  const initialAnswers: Record<string, number | null> = {};
  const initialMarked: Record<string, boolean> = {};
  const initialVisited: Record<string, boolean> = {};
  (answerRows as AnswerRow[] | null)?.forEach((a) => {
    initialAnswers[a.question_id] = a.selected_index;
    initialMarked[a.question_id] = a.marked;
    initialVisited[a.question_id] = a.visited;
  });

  const started = new Date(attempt.started_at).getTime();
  const deadline = started + test.duration_minutes * 60_000;
  const remainingSeconds = Math.max(0, Math.round((deadline - Date.now()) / 1000));

  return (
    <TestRunner
      attemptId={attemptId}
      testName={test.name}
      candidate={(user.user_metadata?.full_name as string | undefined) || user.email || "Candidate"}
      sections={sections}
      initialAnswers={initialAnswers}
      initialMarked={initialMarked}
      initialVisited={initialVisited}
      remainingSeconds={remainingSeconds}
    />
  );
}
