"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { UUID, validProgress } from "@/lib/exam";
import type { AnswerRow, IncorrectQuestion } from "@/lib/types";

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

export async function startAttempt(
  testId: string,
  difficulty: string = "medium",
  sessionId: string | null = null,
) {
  if (!UUID.test(testId)) throw new Error("Invalid test.");
  if (!["easy", "medium", "hard"].includes(difficulty))
    throw new Error("Invalid difficulty.");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    // A guest gets a throwaway account so the attempt can be saved and claimed later.
    const { data, error } = await supabase.auth.signUp({
      email: `guest-${crypto.randomUUID()}@guest.testking.dev`,
      password: crypto.randomUUID() + crypto.randomUUID(),
      options: { data: { full_name: "Guest" } },
    });
    if (error || !data.user)
      throw new Error("Could not start the test. Please try again.");
  }
  const { data, error } = await supabase.rpc("start_exam_attempt", {
    p_test_id: testId,
  });
  if (error || !data)
    throw new Error(
      error
        ? userMessage(error, "Could not start the test. Please try again.")
        : "Could not start the test.",
    );
  // Store difficulty and session_id on the attempt
  await supabase
    .from("attempts")
    .update({ difficulty, session_id: sessionId ?? null })
    .eq("id", data);
  await supabase.rpc("log_event", {
    p_name: "mock_started",
    p_attempt_id: data,
    p_props: { test_id: testId, difficulty, session_id: sessionId ?? null },
  });
  redirect(`/exam/take/${data}`);
}

export async function logEvent(
  name: string,
  attemptId: string | null = null,
  props: Record<string, unknown> = {},
) {
  if (!/^[a-z0-9_.-]{1,60}$/.test(name)) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.rpc("log_event", {
    p_name: name,
    p_attempt_id: attemptId && UUID.test(attemptId) ? attemptId : null,
    p_props: props,
  });
}

export async function reportError(
  attemptId: string,
  questionId: string,
  category: string,
  message: string,
) {
  if (
    !UUID.test(attemptId) ||
    !UUID.test(questionId) ||
    !["wrong_answer", "typo", "explanation", "other"].includes(category) ||
    !message.trim() ||
    message.trim().length > 2000
  )
    return { ok: false, error: "Please check the report." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_error", {
    p_attempt_id: attemptId,
    p_question_id: questionId,
    p_category: category,
    p_message: message,
  });
  return error
    ? { ok: false, error: "Could not send the report. Please try again." }
    : { ok: true };
}

export async function claimAttempt(
  attemptId: string,
  email: string,
  password: string,
) {
  if (!UUID.test(attemptId)) return { ok: false, error: "Invalid attempt." };
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean))
    return { ok: false, error: "Enter a valid email address." };
  if (password.length < 8)
    return { ok: false, error: "Use a password of at least 8 characters." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: clean,
    password,
    options: { data: { full_name: "" } },
  });
  if (error)
    return {
      ok: false,
      error: /registered|exists/i.test(error.message)
        ? "That email already has an account. Sign in first, then retake this mock."
        : error.message,
    };
  if (!data.session)
    return { ok: false, error: "Check your email to confirm, then sign in." };
  const { error: claimError } = await supabase.rpc("claim_guest_attempt", {
    p_attempt_id: attemptId,
  });
  if (claimError) return { ok: false, error: claimError.message };
  await supabase.rpc("log_event", {
    p_name: "result_saved",
    p_attempt_id: attemptId,
    p_props: {},
  });
  revalidatePath(`/results/${attemptId}`);
  return { ok: true };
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
  await supabase.rpc("log_event", {
    p_name: "mock_submitted",
    p_attempt_id: attemptId,
    p_props: {},
  });
  return { ok: true, unsavedExpired: Boolean(data?.unsaved_expired) };
}

export async function logPageView({
  sessionId,
  path,
  referrer,
  userAgent,
  screenWidth,
  screenHeight,
  timeOnPageMs,
  dropped,
}: {
  sessionId: string;
  path: string;
  referrer?: string;
  userAgent?: string;
  screenWidth?: number;
  screenHeight?: number;
  timeOnPageMs?: number;
  dropped?: boolean;
}) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("log_page_view", {
    p_session_id: sessionId,
    p_path: path,
    p_referrer: referrer ?? null,
    p_user_agent: userAgent ?? null,
    p_screen_width: screenWidth ?? null,
    p_screen_height: screenHeight ?? null,
    p_time_on_page_ms: timeOnPageMs ?? null,
    p_dropped: dropped ?? false,
  });
  if (error)
    return { ok: false, error: error.message };
  return { ok: true };
}

export async function getUserIncorrectQuestions() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_user_incorrect_questions");
  if (error) return { ok: false, error: userMessage(error, "Could not load your incorrect questions. Please try again."), questions: [] as IncorrectQuestion[] };
  return { ok: true, questions: (data ?? []) as IncorrectQuestion[] };
}

export async function createPersonalizedMock(
  questionIds: string[],
  testName: string = "Personalized Mock",
) {
  if (!Array.isArray(questionIds) || questionIds.length === 0 || questionIds.length > 500 || questionIds.some((id) => typeof id !== "string" || !UUID.test(id)))
    return { ok: false, error: "Select between 1 and 500 valid questions." };
  if (typeof testName !== "string" || !testName.trim() || testName.trim().length > 120)
    return { ok: false, error: "Use a mock name between 1 and 120 characters." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_personalized_mock", {
    p_question_ids: [...new Set(questionIds)],
    p_test_name: testName.trim(),
  });
  if (error || !data) return { ok: false, error: error ? userMessage(error, "Could not create your mock. Please try again.") : "Could not create your mock." };
  revalidatePath("/dashboard");
  return { ok: true, ...(data as { attemptId: string; testId: string; questionCount: number }) };
}

export async function markQuestionMastered(questionId: string) {
  if (typeof questionId !== "string" || !UUID.test(questionId)) return { ok: false, error: "Invalid question." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please log in." };
  const { error } = await supabase.from("user_incorrect_questions").delete().eq("user_id", user.id).eq("question_id", questionId);
  if (error) return { ok: false, error: "Could not mark this question as mastered. Please try again." };
  revalidatePath("/incorrect-questions");
  return { ok: true };
}
