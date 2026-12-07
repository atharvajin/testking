import { createClient, getUser } from "@/lib/supabase/server";

export async function adminAccess(): Promise<401 | 403 | null> {
  const { data: { user } } = await getUser();
  if (!user) return 401;
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("is_admin,is_banned").eq("id", user.id).maybeSingle();
  if (error) throw new Error("Could not verify admin access.");
  if(!data?.is_admin||data.is_banned)return 403;
  const assurance=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return !assurance.error&&assurance.data.currentLevel==="aal2"?null:403;
}
