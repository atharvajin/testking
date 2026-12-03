import { createClient } from "@/lib/supabase/server";
import type { Attempt, Exam, SectionMeta, TestMeta } from "@/lib/types";

export async function getExams(): Promise<Exam[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("exams").select("*").order("sort_order");
  if (error) throw new Error("Could not load exams.");
  return (data ?? []) as Exam[];
}

export async function getExam(slug: string): Promise<Exam | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("exams").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new Error("Could not load the exam.");
  return (data as Exam) ?? null;
}

export async function getTestsForExam(examId: string): Promise<TestMeta[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tests")
    .select("*")
    .eq("exam_id", examId)
    .neq("kind", "personalized")
    .order("sort_order");
  if (error) throw new Error("Could not load the tests.");
  return (data ?? []) as TestMeta[];
}

export async function getTestBySlug(slug: string): Promise<TestMeta | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("tests").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new Error("Could not load the test.");
  return (data as TestMeta) ?? null;
}

export async function getSections(testId: string): Promise<SectionMeta[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sections")
    .select("*")
    .eq("test_id", testId)
    .order("sort_order");
  if (error) throw new Error("Could not load the sections.");
  return (data ?? []) as SectionMeta[];
}

export type AttemptSummary = Attempt & { tests: { name: string; slug: string } | null };

export async function getAttemptsForUser(): Promise<AttemptSummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from("attempts")
    .select("*, tests(name, slug)")
    .or("session_id.is.null,session_id.not.like.dummy-session-%")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false });
  if (error) throw new Error("Could not load your attempts.");
  return (data ?? []) as AttemptSummary[];
}

export async function getLatestAttempt(testId: string): Promise<Attempt | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("attempts")
    .select("*")
    .eq("user_id", user.id)
    .eq("test_id", testId)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not load your latest attempt.");
  return (data as Attempt) ?? null;
}

export async function getLiveTestCount(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("tests")
    .select("id", { count: "exact", head: true })
    .eq("status", "live")
    .neq("kind", "personalized");
  if (error) throw new Error("Could not count live tests.");
  return count ?? 0;
}

export async function getExamById(id: string): Promise<Exam | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("exams").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load exam details.");
  return data as Exam | null;
}
