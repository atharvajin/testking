"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function startAttempt(testId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: existing } = await supabase
    .from("attempts")
    .select("id")
    .eq("user_id", user.id)
    .eq("test_id", testId)
    .eq("status", "in_progress")
    .maybeSingle();

  if (existing) redirect(`/exam/take/${existing.id}`);

  const { data: created, error } = await supabase
    .from("attempts")
    .insert({ user_id: user.id, test_id: testId })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  redirect(`/exam/take/${created.id}`);
}

export async function saveAnswer(
  attemptId: string,
  questionId: string,
  selectedIndex: number | null,
  marked: boolean
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { data: attempt } = await supabase
    .from("attempts")
    .select("id, status")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!attempt || attempt.status !== "in_progress") return { ok: false };

  await supabase.from("attempt_answers").upsert(
    {
      attempt_id: attemptId,
      question_id: questionId,
      selected_index: selectedIndex,
      marked,
      visited: true,
    },
    { onConflict: "attempt_id,question_id" }
  );

  return { ok: true };
}

export async function submitAttempt(attemptId: string, tabSwitches = 0) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!attempt) redirect("/dashboard");
  if (attempt.status === "submitted") redirect(`/results/${attemptId}`);

  const { data: rows } = await supabase
    .from("sections")
    .select("id, questions(id, correct_index)")
    .eq("test_id", attempt.test_id);

  const questions: { id: string; correct_index: number }[] = (rows ?? []).flatMap(
    (s: { questions: { id: string; correct_index: number }[] }) => s.questions ?? []
  );

  const { data: answers } = await supabase
    .from("attempt_answers")
    .select("question_id, selected_index")
    .eq("attempt_id", attemptId);

  const chosen = new Map<string, number | null>();
  (answers ?? []).forEach((a) => chosen.set(a.question_id, a.selected_index));

  let correct = 0;
  let wrong = 0;
  let unattempted = 0;

  for (const question of questions) {
    const selected = chosen.get(question.id);
    if (selected === null || selected === undefined) unattempted++;
    else if (selected === question.correct_index) correct++;
    else wrong++;
  }

  const score = correct * 1 + wrong * -0.25;

  await supabase
    .from("attempts")
    .update({
      status: "submitted",
      submitted_at: new Date().toISOString(),
      score,
      correct_count: correct,
      wrong_count: wrong,
      unattempted_count: unattempted,
      tab_switches: Math.max(attempt.tab_switches ?? 0, tabSwitches),
    })
    .eq("id", attemptId);

  redirect(`/results/${attemptId}`);
}
