import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { UUID } from "@/lib/exam";

const CLAIM_COOKIE = "testking-guest-claim";

export async function prepareGuestClaim(supabase: SupabaseClient, attemptId: string) {
  const { data, error } = await supabase.rpc("prepare_guest_claim", { p_attempt_id: attemptId });
  if (error || !data) throw new Error("Could not secure your saved attempt. Please retry in the guest session.");
  (await cookies()).set(CLAIM_COOKIE, `${attemptId}:${data}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 7 * 86400,
  });
}

export async function completeGuestClaim(supabase: SupabaseClient): Promise<string | null> {
  const jar = await cookies();
  const saved = jar.get(CLAIM_COOKIE)?.value;
  if (!saved) return null;
  const [attemptId, token] = saved.split(":");
  if (!UUID.test(attemptId ?? "") || !UUID.test(token ?? "")) {
    jar.delete(CLAIM_COOKIE);
    throw new Error("Your saved guest attempt could not be verified.");
  }
  const { error } = await supabase.rpc("claim_guest_attempt", { p_attempt_id: attemptId, p_claim_token: token });
  if (error) throw new Error("Your account is ready, but the guest result could not be linked. Please retry signing in on this browser.");
  jar.delete(CLAIM_COOKIE);
  return `/results/${attemptId}`;
}
