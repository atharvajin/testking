import { cache } from "react";
import { GUEST_MOCK_SLUG } from "@/lib/guest-access";
import { PRACTICE_EXAMS } from "@/lib/practice-exams";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { Exam, SectionMeta, TestMeta } from "@/lib/types";

export const CATALOG_TAG = "public-exam-catalog";
type CatalogSection = SectionMeta & { test_id: string };

// No cookies or user tokens enter this shared cache. Private tests are excluded in SQL.
export const getCatalog = cache(unstable_cache(async () => {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10000) }) },
    },
  );
  const [examsResult, tests, sections] = await Promise.all([
    supabase.from("exams").select("*").order("sort_order"),
    supabase.from("tests")
      .select("id, exam_id, slug, name, description, status, total_questions, duration_minutes, sort_order, kind, difficulty, exam_year")
      .is("owner_id", null).is("archived_at",null).neq("kind", "personalized").order("sort_order"),
    supabase.from("sections")
      .select("id, test_id, name, slug, question_count, sort_order, tests!inner(owner_id, kind)")
      .is("tests.owner_id", null).is("tests.archived_at",null).neq("tests.kind", "personalized").order("sort_order"),
  ]);
  for (const result of [examsResult, tests, sections]) {
    if (result.error) {
      console.error("Public catalog query failed", { code: result.error.code, message: result.error.message });
      throw new Error("Could not load the exam catalog.");
    }
  }
  const exams = (examsResult.data ?? []) as Exam[];
  const supportedIds = new Set(exams.filter(exam => exam.slug === "xat" || PRACTICE_EXAMS.some(profile => profile.slug === exam.slug)).map(exam => exam.id));
  const availableTests = ((tests.data ?? []) as TestMeta[]).filter(test => test.slug === GUEST_MOCK_SLUG || supportedIds.has(test.exam_id));
  const testIds = new Set(availableTests.map(test => test.id));
  return {
    exams: exams,
    tests: availableTests,
    sections: (sections.data ?? []).filter(section => testIds.has(section.test_id)).map(({ tests: _test, ...section }) => section) as CatalogSection[],
  };
}, ["public-exam-catalog-multi-exam-v7", process.env.NEXT_PUBLIC_SUPABASE_URL!], { revalidate: 60, tags: [CATALOG_TAG] }));
