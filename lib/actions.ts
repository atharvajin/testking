"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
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
    message.length > 2000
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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated", questions: [] };

  // Get all incorrect questions for this user across all their submitted attempts
  const { data: incorrect, error } = await supabase
    .from("user_incorrect_questions")
    .select(
      "question_id, selected_index, correct_index, created_at, test_id, tests(name)",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error)
    return { ok: false, error: error.message, questions: [] };

  // Fetch the actual question details using SECURITY DEFINER function (bypasses RLS)
  const questionIds = [...new Set((incorrect ?? []).map((q) => q.question_id))];
  const { data: questionRows, error: qError } = await supabase.rpc(
    "get_question_details",
    { p_question_ids: questionIds },
  );

  // Build a map of question_id -> question details
  const questionMap = new Map(
    ((questionRows ?? []) as any[]).map((q: any) => [q.question_id, q]),
  );

  // Combine with attempt info
  const result = (incorrect ?? []).map((inc) => {
    const q = questionMap.get(inc.question_id);
    return {
      questionId: inc.question_id,
      selectedIndex: inc.selected_index,
      correctIndex: inc.correct_index,
      wrongAt: inc.created_at,
      testId: inc.test_id,
      testName: (inc as any).tests?.name || "Unknown Test",
      question: q
        ? {
            id: q.question_id,
            stem: q.stem,
            options: q.options,
            correctIndex: q.correct_index,
            explanation: q.explanation,
            topic: q.topic,
            difficulty: q.difficulty,
            questionType: q.question_type,
            mainCategory: q.main_category,
            subTopic: q.sub_topic,
            trapDetails: q.trap_details,
            examName: q.exam_name,
            srNo: q.sr_no,
          }
        : null,
    };
  });

  return { ok: true, questions: result };
}

export async function createPersonalizedMock(
  questionIds: string[],
  testName: string = "Personalized Mock",
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  if (!questionIds || questionIds.length === 0)
    return { ok: false, error: "No questions selected" };

  // Fetch the question details using SECURITY DEFINER function (bypasses RLS)
  const { data: questionRows, error: qError } = await supabase.rpc(
    "get_question_details",
    { p_question_ids: questionIds },
  );

  if (qError || !questionRows)
    return { ok: false, error: "Could not fetch questions" };

  // Map to the expected format
  const questions = (questionRows as any[]).map((q: any) => ({
    id: q.question_id,
    stem: q.stem,
    options: q.options,
    correct_index: q.correct_index,
    explanation: q.explanation,
    topic: q.topic,
    difficulty: q.difficulty,
    question_type: q.question_type,
    main_category: q.main_category,
    sub_topic: q.sub_topic,
    trap_details: q.trap_details,
    exam_name: q.exam_name,
    sr_no: q.sr_no,
  }));

  // Create a new test for the personalized mock
  const { data: test, error: testError } = await supabase
    .from("tests")
    .insert({
      exam_id: null, // personalized mocks don't belong to a standard exam
      slug: `personalized-${crypto.randomUUID().slice(0, 8)}`,
      name: testName,
      description: "Personalized mock compiled from your incorrect questions",
      status: "live",
      total_questions: questions.length,
      duration_minutes: Math.max(10, Math.ceil(questions.length * 0.8)), // ~0.8 min per question
      sort_order: 9999,
    })
    .select()
    .single();

  if (testError || !test)
    return { ok: false, error: "Could not create test" };

  // Create a section for the personalized mock
  const { data: section, error: sectionError } = await supabase
    .from("sections")
    .insert({
      test_id: test.id,
      name: "Personalized Questions",
      slug: "personalized-questions",
      question_count: questions.length,
      sort_order: 1,
    })
    .select()
    .single();

  if (sectionError || !section)
    return { ok: false, error: "Could not create section" };

  // Insert question copies for the personalized mock
  const questionInserts = questions.map((q, idx) => ({
    section_id: section.id,
    position: idx + 1,
    stem: q.stem,
    options: q.options,
    correct_index: q.correct_index,
    explanation: q.explanation,
    topic: q.sub_topic || q.topic,
    difficulty: q.difficulty || "medium",
    question_type: q.question_type,
    main_category: q.main_category,
    sub_topic: q.sub_topic,
    trap_details: q.trap_details,
    exam_name: q.exam_name,
    sr_no: q.sr_no ?? idx + 1,
  }));

  const { data: insertedQuestions, error: qInsertError } = await supabase
    .from("questions")
    .insert(questionInserts)
    .select("id, position");

  if (qInsertError || !insertedQuestions)
    return { ok: false, error: "Could not insert questions" };

  // Start the exam attempt using the existing RPC
  const { data: attemptData, error: attemptError } = await supabase.rpc(
    "start_exam_attempt",
    { p_test_id: test.id },
  );

  if (attemptError || !attemptData)
    return {
      ok: false,
      error: "Could not start attempt: " + (attemptError?.message || "unknown"),
    };

  // Mark these questions as mastered (remove from incorrect list) since user is re-attempting
  await supabase
    .from("user_incorrect_questions")
    .delete()
    .eq("user_id", user.id)
    .in("question_id", questionIds);

  return {
    ok: true,
    attemptId: attemptData,
    testId: test.id,
    questionCount: questions.length,
  };
}

export async function markQuestionMastered(questionId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { error } = await supabase
    .from("user_incorrect_questions")
    .delete()
    .eq("user_id", user.id)
    .eq("question_id", questionId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
