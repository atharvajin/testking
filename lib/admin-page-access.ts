import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";

// Only shared inside the current RSC request; never a cross-account cache.
const pageAccount = cache(async () => {
  const account = await getUser();
  if (!account.data.user || !account.data.profile?.is_admin || account.data.profile.is_banned) return { ...account.data, verified: false };
  const client = await createClient();
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  return { ...account.data, verified: !assurance.error && assurance.data.currentLevel === "aal2" };
});
export async function requireAdminPage(path: string) {
  const account = await pageAccount();
  if (!account.user || account.profile?.is_banned) redirect("/login?next=" + encodeURIComponent(path));
  if (!account.profile?.is_admin) redirect("/dashboard");
  if (!account.verified) redirect("/account/security");
  return account;
}
