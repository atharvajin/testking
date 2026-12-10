import { cache } from "react";
import { GUEST_MOCK_SLUG } from "@/lib/guest-access";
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
  const [exams, tests, sections] = await Promise.all([
    supabase.from("exams").select("*").order("sort_order"),
    supabase.from("tests")
      .select("id, exam_id, slug, name, description, status, total_questions, duration_minutes, sort_order, kind, difficulty")
      .is("owner_id", null).is("archived_at",null).neq("kind", "personalized").eq("slug", GUEST_MOCK_SLUG).order("sort_order"),
    supabase.from("sections")
      .select("id, test_id, name, slug, question_count, sort_order, tests!inner(owner_id, kind)")
      .is("tests.owner_id", null).is("tests.archived_at",null).neq("tests.kind", "personalized").eq("tests.slug", GUEST_MOCK_SLUG).order("sort_order"),
  ]);
  for (const result of [exams, tests, sections]) {
    if (result.error) {
      console.error("Public catalog query failed", { code: result.error.code, message: result.error.message });
      throw new Error("Could not load the exam catalog.");
    }
  }
  return {
    exams: (exams.data ?? []) as Exam[],
    tests: (tests.data ?? []) as TestMeta[],
    sections: (sections.data ?? []).map(({ tests: _test, ...section }) => section) as CatalogSection[],
  };
}, ["public-exam-catalog-mock-1-only-v4", process.env.NEXT_PUBLIC_SUPABASE_URL!], { revalidate: 60, tags: [CATALOG_TAG] }));
