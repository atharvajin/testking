import { createClient } from "@/lib/supabase/server";
import type { AttemptRace } from "@/lib/race";

export async function getAttemptRace(attemptId: string): Promise<AttemptRace | null> {
  const { data, error } = await (await createClient()).rpc("get_attempt_race", { p_attempt_id: attemptId });
  if (error) {
    console.error("Race comparison unavailable", { code: error.code });
    return null;
  }
  return data as AttemptRace;
}
