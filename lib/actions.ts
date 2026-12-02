"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID, validProgress } from "@/lib/exam";
import type { AnswerRow } from "@/lib/types";

function userMessage(
  error: { code?: string; message: string },
  fallback: string,
) {
  return error.code === "P0001" ||
    error.message === "Please log in." ||
    error.message === "Attempt not found."
    ? error.message
    : fallback;
}

export async function startAttempt(testId: string) {
  if (!UUID.test(testId)) throw new Error("Invalid test.");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("start_exam_attempt", {
    p_test_id: testId,
  });
  if (error || !data)
    throw new Error(
      error
        ? userMessage(error, "Could not start the test. Please try again.")
        : "Could not start the test.",
    );
  redirect(`/exam/take/${data}`);
}

export async function saveProgress(
  attemptId: string,
  rows: AnswerRow[],
  tabSwitches: number,
  lastQuestionId: string | null,
) {
  if (
    !UUID.test(attemptId) ||
    !validProgress(rows) ||
    !Number.isSafeInteger(tabSwitches) ||
    tabSwitches < 0 ||
    tabSwitches > 2147483647 ||
    (lastQuestionId !== null && !UUID.test(lastQuestionId))
  )
    return { ok: false, error: "Invalid progress." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_exam_progress", {
    p_attempt_id: attemptId,
    p_answers: rows,
    p_tab_switches: tabSwitches,
    p_last_question_id: lastQuestionId,
  });
  if (error)
    return {
      ok: false,
      error: userMessage(
        error,
        "Saving is temporarily unavailable. Please retry before time runs out.",
      ),
    };
  return data as { ok: boolean; expired?: boolean; error?: string };
}

export async function submitAttempt(
  attemptId: string,
  rows: AnswerRow[] = [],
  tabSwitches = 0,
  lastQuestionId: string | null = null,
) {
  if (
    !UUID.test(attemptId) ||
    !validProgress(rows) ||
    !Number.isSafeInteger(tabSwitches) ||
    tabSwitches < 0 ||
    tabSwitches > 2147483647 ||
    (lastQuestionId !== null && !UUID.test(lastQuestionId))
  )
    return { ok: false, error: "Invalid submission." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_exam_attempt", {
    p_attempt_id: attemptId,
    p_answers: rows,
    p_tab_switches: tabSwitches,
    p_last_question_id: lastQuestionId,
  });
  if (error)
    return {
      ok: false,
      error: userMessage(
        error,
        "Your test could not be submitted. Please try again.",
      ),
    };
  return { ok: true, unsavedExpired: Boolean(data?.unsaved_expired) };
}
