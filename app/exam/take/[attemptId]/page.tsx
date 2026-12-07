import { notFound, redirect } from "next/navigation";
import TestRunner from "@/components/TestRunner";
import { createClient, getUser } from "@/lib/supabase/server";
import type { AnswerRow, AttemptContent } from "@/lib/types";
import { UUID } from "@/lib/exam";
import { GUEST_MOCK_SLUG, isGuest } from "@/lib/guest-access";
import { getAttemptRace } from "@/lib/race-data";

export default async function TakePage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  if (!UUID.test(attemptId)) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");
  if (isGuest(user)) {
    const { data: trial, error } = await supabase.rpc("guest_trial_attempt");
    if (error) throw new Error("Could not check your guest mock.");
    if (trial?.id === attemptId && trial.status === "submitted") redirect(`/results/${attemptId}`);
    if (!trial || trial.id !== attemptId || trial.test_slug !== GUEST_MOCK_SLUG) redirect("/guest-signup");
  }

  const { data: attempt, error: attemptError } = await supabase
    .from("attempts")
    .select(
      "id, test_id, status, started_at, deadline_at, submit_after, correct_mark, wrong_mark, tab_switches, last_question_id",
    )
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (attemptError) throw new Error("Could not load your attempt.");
  if (!attempt) notFound();
  if (attempt.status === "submitted") redirect(`/results/${attemptId}`);

  const { data: contentData, error: contentError } = await supabase.rpc(
    "get_exam_content",
    { p_attempt_id: attemptId },
  );
  if(contentError?.message==="Attempt expired."){
    const {error}=await supabase.rpc("submit_exam_attempt",{p_attempt_id:attemptId,p_answers:[],p_tab_switches:attempt.tab_switches,p_last_question_id:attempt.last_question_id});
    if(error)throw new Error("Could not finish your expired attempt. Please try again.");
    redirect(`/results/${attemptId}`);
  }
  if (contentError || !contentData)
    throw new Error("Could not load the test questions.");
  const content = contentData as AttemptContent;

  const [{ data: answerRows, error: answerError }, race] = await Promise.all([
    supabase.from("attempt_answers").select("question_id, selected_index, marked, visited, time_ms").eq("attempt_id", attemptId),
    getAttemptRace(attemptId),
  ]);

  if (answerError) throw new Error("Could not load your saved answers.");
  if ((answerRows?.length ?? 0) > 0) {
    await supabase.rpc("log_event", {
      p_name: "mock_returned",
      p_attempt_id: attemptId,
      p_props: {},
    });
  }
  const sections = content.sections.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    questions: [...(s.questions ?? [])].sort((a, b) => a.position - b.position),
  }));

  const initialAnswers: Record<string, number | null> = {};
  const initialMarked: Record<string, boolean> = {};
  const initialVisited: Record<string, boolean> = {};
  const initialTimeMs: Record<string, number> = {};
  (answerRows as AnswerRow[] | null)?.forEach((a) => {
    initialAnswers[a.question_id] = a.selected_index;
    initialMarked[a.question_id] = a.marked;
    initialVisited[a.question_id] = a.visited;
    initialTimeMs[a.question_id] = a.time_ms ?? 0;
  });

  const now = new Date(content.server_now).getTime();
  const remainingSeconds = Math.max(
    0,
    Math.ceil((new Date(attempt.deadline_at).getTime() - now) / 1000),
  );
  // TEMP: 20-minute submit lock disabled for testing. Restore to the
  // Math.max(0, Math.ceil((submit_after - now) / 1000)) calculation.
  const submitInSeconds = 0;

  return (
    <TestRunner
      attemptId={attemptId}
      guest={isGuest(user)}
      testName={content.test_name}
      candidate={
        (user.user_metadata?.full_name as string | undefined) ||
        user.email ||
        "Candidate"
      }
      sections={sections}
      initialAnswers={initialAnswers}
      initialMarked={initialMarked}
      initialVisited={initialVisited}
      initialTimeMs={initialTimeMs}
      totalDurationMs={new Date(attempt.deadline_at).getTime() - new Date(attempt.started_at).getTime()}
      race={race}
      remainingSeconds={remainingSeconds}
      submitInSeconds={submitInSeconds}
      correctMark={Number(attempt.correct_mark)}
      wrongMark={Number(attempt.wrong_mark)}
      initialTabSwitches={attempt.tab_switches}
      lastQuestionId={attempt.last_question_id}
    />
  );
}
