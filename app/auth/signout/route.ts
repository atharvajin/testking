import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { recordSecurityEvent } from "@/lib/security/auth-limit";

export async function POST() {
  await recordSecurityEvent("logout_local");
  const supabase = await createClient();
  await supabase.auth.signOut({scope:"local"});
  redirect("/");
}
