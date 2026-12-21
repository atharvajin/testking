import { createClient, getUser } from "@/lib/supabase/server";
import { getCatalog } from "@/lib/catalog";
import type { Attempt, Exam, SectionMeta, TestMeta } from "@/lib/types";

export async function getExams(): Promise<Exam[]> {
  return (await getCatalog()).exams;
}
export async function getExam(slug: string): Promise<Exam | null> {
  return (await getCatalog()).exams.find(exam => exam.slug === slug) ?? null;
}
export async function getTestsForExam(examId: string): Promise<TestMeta[]> {
  return (await getCatalog()).tests.filter(test => test.exam_id === examId);
}
export async function getTestBySlug(slug: string): Promise<TestMeta | null> {
  const test = (await getCatalog()).tests.find(test => test.slug === slug);
  if (test) return test;
  // Personalized mocks remain owner-checked, live reads rather than shared cache entries.
  const supabase = await createClient();
  const { data, error } = await supabase.from("tests").select("*").eq("slug", slug).eq("kind", "personalized").is("archived_at",null).maybeSingle();
  if (error) {
    console.error("Test query failed", { code: error.code, message: error.message });
    throw new Error("Could not load the test.");
  }
  return (data as TestMeta) ?? null;
}
export async function getSections(testId: string): Promise<SectionMeta[]> {
  return (await getCatalog()).sections.filter(section => section.test_id === testId);
}

export type AttemptSummary = Pick<Attempt,
  "id" | "test_id" | "status" | "score" | "correct_count" | "wrong_count" |
  "total_questions" | "correct_mark" | "started_at" | "deadline_at" | "score_breakdown"
> & { tests: { name: string; slug: string } | null };

export async function getAttemptsForUser(testIds?: string[]): Promise<AttemptSummary[]> {
  if (testIds && !testIds.length) return [];
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) return [];
  let query = supabase
    .from("attempts")
    .select("id,test_id,status,score,correct_count,wrong_count,total_questions,correct_mark,started_at,deadline_at,score_breakdown,tests(name,slug)")
    .or("session_id.is.null,session_id.not.like.dummy-session-%")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false });
  if (testIds) query = query.in("test_id", testIds);
  // The test_id foreign key embeds one test, not an array of related tests.
  const { data, error } = await query.returns<AttemptSummary[]>();
  if (error) {
    console.error("Attempts query failed", { code: error.code, message: error.message });
    throw new Error("Could not load your attempts.");
  }
  return data ?? [];
}

export async function getLatestAttempt(testId: string): Promise<Attempt | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("attempts")
    .select("*")
    .eq("user_id", user.id)
    .eq("test_id", testId)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("Latest attempt query failed", { code: error.code, message: error.message });
    throw new Error("Could not load your latest attempt.");
  }
  return (data as Attempt) ?? null;
}

export async function getLiveTestCount(): Promise<number> {
  return (await getCatalog()).tests.filter(test => test.status === "live").length;
}
export async function getExamById(id: string): Promise<Exam | null> {
  return (await getCatalog()).exams.find(exam => exam.id === id) ?? null;
}
