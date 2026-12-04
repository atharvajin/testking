import { redirect } from "next/navigation";
import GuestClaim from "@/components/GuestClaim";
import { createClient, getUser } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest-access";
import { safeNext } from "@/lib/exam";

export default async function GuestSignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next ?? "/tests/snap-mock-1");
  const { data: { user } } = await getUser();
  if (user && !isGuest(user)) redirect(next === "/guest-signup" ? "/dashboard" : next);
  const { data: trial, error } = user ? await (await createClient()).rpc("guest_trial_attempt") : { data: null, error: null };
  if (error) throw new Error("Could not check your guest attempt.");
  return <GuestClaim attemptId={trial?.status === "submitted" ? trial.id : undefined} next={next} />;
}
