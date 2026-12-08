import { NextResponse } from "next/server";
import { getAttemptRace } from "@/lib/race-data";

export async function GET(_request: Request, {params}: {params: Promise<{attemptId:string}>}) {
  const {attemptId}=await params;
  // The database checks ownership and guest access before returning anonymous pace data.
  const race=await getAttemptRace(attemptId);
  return NextResponse.json({race},{headers:{"Cache-Control":"private, no-store"}});
}
