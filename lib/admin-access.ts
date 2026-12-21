import { createClient, getUser } from "@/lib/supabase/server";

export async function adminAccess(): Promise<401 | 403 | null> {
  const { data: { user, profile } } = await getUser();
  if (!user) return 401;
  // getUser already verifies this profile against the live session. Reuse it
  // here too: React cache does not deduplicate reads in route handlers.
  if (!profile?.is_admin || profile.is_banned) return 403;
  const supabase = await createClient();
  const assurance=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return !assurance.error&&assurance.data.currentLevel==="aal2"?null:403;
}
