"use server";

import { createClient, getUser } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest-access";
import { getPlannerExams } from "@/lib/planner-data";
import { indiaToday } from "@/lib/exam-calendar";
import { validatePlanner, type PlannerState } from "@/lib/planner";

export async function savePlanner(input: unknown): Promise<{ ok: true; state: PlannerState } | { ok: false; error: string }> {
  const { data: { user } } = await getUser();
  if (!user || isGuest(user)) return { ok: false, error: "Sign in to save your study plan." };
  let next: PlannerState;
  try { next = validatePlanner(input, (await getPlannerExams()).exams, indiaToday()); }
  catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Check your planner details." }; }
  const supabase = await createClient();
  const row = { user_id: user.id, preferences: next.preferences, tasks: next.tasks, revision: next.revision + 1, updated_at: new Date().toISOString() };
  // Revision matching makes concurrent tabs fail safely instead of overwriting another plan.
  const result = next.revision === 0
    ? await supabase.from("study_plans").insert(row).select("revision").maybeSingle()
    : await supabase.from("study_plans").update(row).eq("user_id", user.id).eq("revision", next.revision).select("revision").maybeSingle();
  if (result.error?.code === "23505" || (!result.error && !result.data)) return { ok: false, error: "This plan changed in another tab or device. Reload to use the latest version." };
  if (result.error) return { ok: false, error: "Your changes were not saved. Your previous plan is safe; please try again." };
  return { ok: true, state: { ...next, revision: result.data!.revision } };
}
