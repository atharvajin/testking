"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog";
import { createClient, getUser } from "@/lib/supabase/server";
import { UUID } from "@/lib/exam";
import type { AdminDashboard, AdminActionResult, AdminUsersPage, SecurityAlert } from "@/lib/admin-types";

function failure(error: { code?: string; message: string }, fallback: string): AdminActionResult {
  console.error("Admin operation failed", { code: error.code });
  return { ok: false, error: error.code === "P0001" || error.code === "42501" ? error.message : fallback };
}
export async function getAdminDashboard(): Promise<AdminDashboard> {
  const { data: { user } } = await getUser();
  if (!user) redirect("/login?next=/admin");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_admin_dashboard");
  if (error) {
    if (error.code === "42501") redirect("/account/security");
    console.error("Admin dashboard failed", { code: error.code });
    throw new Error("Could not load the admin console.");
  }
  if (!data) throw new Error("Could not load the admin console.");
  after(async () => { const {error}=await supabase.rpc("record_security_audit", { p_event: "admin_view" }); if(error)console.error("Admin audit failed",{code:error.code}); });
  return data as AdminDashboard;
}
export async function getSecurityAlerts(): Promise<SecurityAlert[]> {
  const { data: { user } } = await getUser();
  if (!user) redirect("/login?next=/admin");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_security_alerts");
  if (error) {
    if (error.code === "42501") redirect("/account/security");
    console.error("Security alerts failed", { code: error.code });
    throw new Error("Could not load security alerts.");
  }
  return (data as SecurityAlert[] | null) ?? [];
}
export async function getAdminUsers(page = 1): Promise<AdminUsersPage> {
  const { data: { user } } = await getUser();
  if (!user) redirect("/login?next=/admin");
  const safePage = Number.isSafeInteger(page) && page > 0 && page <= 100000 ? page : 1;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_admin_users", { p_page: safePage });
  if (error) {
    if (error.code === "42501") redirect("/account/security");
    console.error("Admin users failed", { code: error.code });
    throw new Error("Could not load the users list.");
  }
  if (!data) throw new Error("Could not load the users list.");
  after(async () => { const {error}=await supabase.rpc("record_security_audit", { p_event: "admin_view" }); if(error)console.error("Admin audit failed",{code:error.code}); });
  return data as AdminUsersPage;
}
export async function toggleBlockUser(userId: string, block: boolean): Promise<AdminActionResult> {
  if (typeof userId !== "string" || !UUID.test(userId) || typeof block !== "boolean") return { ok: false, error: "Invalid user or account status." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_user_blocked", { p_user_id: userId, p_blocked: block });
  if (error) return failure(error, "Could not update this account.");
  revalidatePath("/admin");
  return { ok: true };
}
export async function uploadQuestionBank(bank: unknown): Promise<AdminActionResult> {
  if (!bank || typeof bank !== "object" || Array.isArray(bank)) return { ok: false, error: "Provide a question bank JSON object." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_upload_question_bank", { p_bank: bank });
  if (error) return failure(error, "Could not import the question bank. No changes were saved.");
  revalidateTag(CATALOG_TAG);
  revalidatePath("/admin");
  revalidatePath("/exams");
  return { ok: true };
}
export async function resolveReportedQuestion(reportId: number): Promise<AdminActionResult> {
  if (!Number.isSafeInteger(reportId) || reportId < 1) return { ok: false, error: "Invalid report." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_resolve_report", { p_report_id: reportId });
  if (error) return failure(error, "Could not resolve this report.");
  revalidatePath("/admin");
  return { ok: true };
}
