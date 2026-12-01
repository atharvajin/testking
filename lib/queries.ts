import { createClient } from "@/lib/supabase/server";
import type { Attempt, Exam, SectionMeta, TestMeta } from "@/lib/types";

export async function getExams(): Promise<Exam[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("exams").select("*").order("sort_order");
  return (data ?? []) as Exam[];
}

export async function getExam(slug: string): Promise<Exam | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("exams").select("*").eq("slug", slug).maybeSingle();
  return (data as Exam) ?? null;
}

export async function getTestsForExam(examId: string): Promise<TestMeta[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tests")
    .select("*")
    .eq("exam_id", examId)
    .order("sort_order");
  return (data ?? []) as TestMeta[];
}

export async function getTestBySlug(slug: string): Promise<TestMeta | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("tests").select("*").eq("slug", slug).maybeSingle();
  return (data as TestMeta) ?? null;
}

export async function getSections(testId: string): Promise<SectionMeta[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("sections")
    .select("*")
    .eq("test_id", testId)
    .order("sort_order");
  return (data ?? []) as SectionMeta[];
}

export type AttemptSummary = Attempt & { tests: { name: string; slug: string } | null };

export async function getAttemptsForUser(): Promise<AttemptSummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await supabase
    .from("attempts")
    .select("*, tests(name, slug)")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false });
  return (data ?? []) as AttemptSummary[];
}

export async function getLatestAttempt(testId: string): Promise<Attempt | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("attempts")
    .select("*")
    .eq("user_id", user.id)
    .eq("test_id", testId)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as Attempt) ?? null;
}

export async function getLiveTestCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("tests")
    .select("id", { count: "exact", head: true })
    .eq("status", "live");
  return count ?? 0;
}
