"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { UUID, validProgress } from "@/lib/exam";
import type { AnswerRow, IncorrectQuestion } from "@/lib/types";
import { GUEST_MOCK_SLUG, isGuest } from "@/lib/guest-access";
import {analyticsPage} from "@/lib/site-analytics";
import { practiceExam } from "@/lib/practice-exams";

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
  sessionId: string | null = null,
  captchaToken = "",
) {
  if (!UUID.test(testId)) throw new Error("Invalid test.");
  if(sessionId!==null&&(typeof sessionId!=="string"||!UUID.test(sessionId)))throw new Error("Invalid session.");
  if(typeof captchaToken!=="string"||captchaToken.length>4096)throw new Error("Invalid verification.");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const {data:test,error:testError}=await supabase.from("tests").select("slug,difficulty,kind,exams(slug)").eq("id",testId).maybeSingle();
  if(testError||!test)throw new Error("Could not load this mock.");
  const exam = Array.isArray(test.exams) ? test.exams[0] : test.exams;
  if (test.slug !== GUEST_MOCK_SLUG && test.kind !== "personalized" && exam?.slug !== "xat" && !practiceExam(exam?.slug ?? "")) throw new Error("This mock is no longer available. Please choose an available paper.");
  const difficulty=test.difficulty??"medium";
  if (isGuest(user)) {
    if (test?.slug !== GUEST_MOCK_SLUG) redirect("/guest-signup");
    if (user) {
      const { data: trial, error: trialError } = await supabase.rpc("guest_trial_attempt");
      if (trialError) throw new Error("Could not check your guest mock.");
      if (trial?.status === "submitted") redirect(`/results/${trial.id}`);
      if (trial && trial.test_slug !== GUEST_MOCK_SLUG) redirect("/guest-signup");
    }
  }
  if (!user) {
    if (!captchaToken) return { error: "Complete verification before starting your trial." };
    const options = { data: { full_name: "Guest" }, captchaToken: captchaToken || undefined };
    // The staged rollout keeps existing deployments working until anonymous Auth is enabled.
    const { data, error } = process.env.GUEST_ANONYMOUS_AUTH === "true"
      ? await supabase.auth.signInAnonymously({ options })
      : await supabase.auth.signUp({
          email: `guest-${crypto.randomUUID()}@guest.testking.dev`,
          password: crypto.randomUUID() + crypto.randomUUID(),
          options,
        });
    if (error || !data.user || !data.session)
      return { error: error?.code === "captcha_failed" || /captcha/i.test(error?.message ?? "")
        ? "Verification did not pass. Refresh the page and try again."
        : "Could not start the test. Please try again." };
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

export async function saveProgress(
  attemptId: string,
  rows: AnswerRow[],
  tabSwitches: number,
  lastQuestionId: string | null,
  batchId?: string,
) {
  if (
    !UUID.test(attemptId) || (batchId !== undefined && !UUID.test(batchId)) ||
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
    p_batch_id: batchId??null,
  });
  if (error)
    return {
      ok: false,
      error: userMessage(
        error,
        "Saving is temporarily unavailable. Please retry before time runs out.",
      ),
    };
  return data as { ok: boolean; expired?: boolean; error?: string; ignored_question_ids?: string[] };
}

export async function getAttemptClock(attemptId: string) {
  if(typeof attemptId!=="string"||!UUID.test(attemptId))return null;
  const {data,error}=await(await createClient()).rpc("get_attempt_clock",{p_attempt_id:attemptId});
  return error ? null : data as {serverNow:string;deadlineAt:string};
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
  if(typeof sessionId!=="string"||!UUID.test(sessionId)||typeof path!=="string"||!analyticsPage(path)||[screenWidth,screenHeight].some(n=>n!==undefined&&(!Number.isInteger(n)||n<0||n>16000))||(timeOnPageMs!==undefined&&(!Number.isInteger(timeOnPageMs)||timeOnPageMs<0||timeOnPageMs>86400000)))return {ok:false,error:"Invalid page view."};
  const supabase = await createClient();
  const { error } = await supabase.rpc("log_page_view", {
    p_session_id: sessionId,
    p_path: path,
    p_referrer: null,
    p_user_agent: null,
    p_screen_width: screenWidth ?? null,
    p_screen_height: screenHeight ?? null,
    p_time_on_page_ms: timeOnPageMs ?? null,
    p_dropped: dropped ?? false,
  });
  if (error)
    return { ok: false, error: "Could not record this visit." };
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
