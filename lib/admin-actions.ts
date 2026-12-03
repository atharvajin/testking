"use server";

import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog";
import { createClient, getUser } from "@/lib/supabase/server";
import { UUID } from "@/lib/exam";

/* ---------- stats ---------- */
export async function getAdminStats() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect("/dashboard");

  const [totalRes, activeRes, guestRes] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .is("is_banned", false),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .ilike("email", "%@guest.testking.dev"),
  ]);

  return {
    totalUsers: totalRes.count ?? 0,
    activeUsers: activeRes.count ?? 0,
    guestUsers: guestRes.count ?? 0,
    bannedUsers: (totalRes.count ?? 0) - (activeRes.count ?? 0),
  };
}

export async function listUsers() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect("/dashboard");

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, is_banned, created_at, last_login_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load users.");
  return data;
}

export async function toggleBlockUser(userId: string, block: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect("/dashboard");

  if (!UUID.test(userId)) return { ok: false, error: "Invalid user." };

  const { error } = await supabase
    .from("profiles")
    .update({ is_banned: block })
    .eq("id", userId);
  if (error) return { ok: false, error: "Could not update user." };

  revalidatePath("/admin");
  return { ok: true };
}

/* ---------- question bank upload ---------- */

export type QuestionBankRow = {
  section_name: string;
  section_slug: string;
  position: number;
  stem: string;
  options: string[];
  correct_index: number;
  explanation?: string;
  topic?: string;
  difficulty?: string;
};

export type QuestionBankUpload = {
  exam_slug: string;
  exam_name: string;
  test_slug: string;
  test_name: string;
  duration_minutes: number;
  correct_mark: number;
  wrong_mark: number;
  sections: QuestionBankRow[];
};

export async function uploadQuestionBank(bank: QuestionBankUpload) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect("/dashboard");

  // Upsert exam
  const { data: exam, error: examError } = await supabase
    .from("exams")
    .upsert(
      {
        slug: bank.exam_slug,
        name: bank.exam_name,
        status: "live",
        total_questions: bank.sections.reduce(
          (n, s) => n + 1,
          0,
        ),
        duration_minutes: bank.duration_minutes,
        correct_mark: bank.correct_mark,
        wrong_mark: bank.wrong_mark,
        sort_order: 0,
      },
      { onConflict: "slug" },
    )
    .select()
    .maybeSingle();
  if (examError) return { ok: false, error: examError.message };

  // Upsert test
  const { data: test, error: testError } = await supabase
    .from("tests")
    .upsert(
      {
        exam_id: exam.id,
        slug: bank.test_slug,
        name: bank.test_name,
        status: "live",
        total_questions: bank.sections.reduce((n, s) => n + 1, 0),
        duration_minutes: bank.duration_minutes,
        sort_order: 0,
      },
      { onConflict: "slug" },
    )
    .select()
    .maybeSingle();
  if (testError) return { ok: false, error: testError.message };

  // Group rows by section
  const bySection = new Map<string, QuestionBankRow[]>();
  for (const row of bank.sections) {
    const arr = bySection.get(row.section_slug) ?? [];
    arr.push(row);
    bySection.set(row.section_slug, arr);
  }

  let sortOrder = 0;
  for (const [sectionSlug, rows] of bySection) {
    const { data: section, error: sectionError } = await supabase
      .from("sections")
      .upsert(
        {
          test_id: test.id,
          name: rows[0].section_name,
          slug: sectionSlug,
          question_count: rows.length,
          sort_order: sortOrder++,
        },
        { onConflict: "test_id,slug" },
      )
      .select()
      .maybeSingle();
    if (sectionError) return { ok: false, error: sectionError.message };

    let pos = 0;
    for (const row of rows) {
      const { error: qError } = await supabase.from("questions").upsert(
        {
          section_id: section.id,
          position: pos++,
          stem: row.stem,
          options: row.options,
          correct_index: row.correct_index,
          explanation: row.explanation ?? null,
          topic: row.topic ?? null,
          difficulty: row.difficulty ?? "medium",
        },
        { onConflict: "section_id,position" },
      );
      if (qError) return { ok: false, error: qError.message };
    }
  }

  revalidateTag(CATALOG_TAG);
  revalidatePath("/admin");
  return { ok: true };
}

/* ---------- reported questions ---------- */

export type ReportedQuestion = {
  id: number;
  question_id: string;
  question_stem: string | null;
  attempt_id: string | null;
  user_email: string | null;
  user_name: string | null;
  category: string;
  message: string | null;
  created_at: string;
};

export async function listReportedQuestions() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect("/dashboard");

  const { data: reports, error } = await supabase
    .from("error_reports")
    .select("id, user_id, attempt_id, question_id, category, message, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load reported questions.");

  const userIds = [...new Set((reports ?? []).map((r) => r.user_id).filter(Boolean))];
  const questionIds = [...new Set((reports ?? []).map((r) => r.question_id).filter(Boolean))];
  const attemptIds = [...new Set((reports ?? []).map((r) => r.attempt_id).filter(Boolean))];

  // Sanitize UUID lists for parameterized IN filters — prevents SQL injection
  // via string interpolation. UUIDs are validated by the DB schema but we
  // quote them defensively for PostgREST's expected format.
  const quotedUserIds = userIds.map(id => `"${id}"`).join(",");
  const quotedQuestionIds = questionIds.map(id => `"${id}"`).join(",");
  const quotedAttemptIds = attemptIds.map(id => `"${id}"`).join(",");

  const [profRes, qRes, aRes] = await Promise.all([
    userIds.length
      ? supabase.from("profiles").select("id, email, full_name").filter("id", "in", `(${quotedUserIds})`)
      : { data: [] },
    questionIds.length
      ? supabase.from("questions").select("id, stem").filter("id", "in", `(${quotedQuestionIds})`)
      : { data: [] },
    attemptIds.length
      ? supabase.from("attempts").select("id").filter("id", "in", `(${quotedAttemptIds})`)
      : { data: [] },
  ]);

  const users = new Map((profRes.data ?? []).map((p: any) => [p.id, p]));
  const questions = new Map((qRes.data ?? []).map((q: any) => [q.id, q]));
  const attempts = new Set((aRes.data ?? []).map((a: any) => a.id));

  const rows: ReportedQuestion[] = (reports ?? []).map((r: any) => {
    const u = users.get(r.user_id);
    return {
      id: r.id,
      question_id: r.question_id,
      question_stem: questions.get(r.question_id)?.stem ?? null,
      attempt_id: r.attempt_id ?? null,
      user_email: u?.email ?? null,
      user_name: u?.full_name ?? null,
      category: r.category,
      message: r.message,
      created_at: r.created_at,
    };
  });
  return rows;
}

/* ---------- most given mock ---------- */

export type MockUsage = {
  test_id: string;
  test_name: string;
  attempt_count: number;
};

export async function listMostGivenMocks() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect("/dashboard");

  const { data, error } = await supabase
    .from("attempts")
    .select("test_id, tests(name)")
    .eq("status", "submitted");
  if (error) throw new Error("Could not load mock usage.");

  const counts = new Map<string, { name: string; n: number }>();
  for (const a of data ?? []) {
    const tests = a.tests as any;
    const name = Array.isArray(tests) ? tests[0]?.name : tests?.name;
    const t = counts.get(a.test_id) ?? { name: name ?? "Mock", n: 0 };
    t.n++;
    counts.set(a.test_id, t);
  }
  return Array.from(counts.values())
    .sort((a, b) => b.n - a.n)
    .map((t) => ({ test_id: "", test_name: t.name, attempt_count: t.n }));
}
