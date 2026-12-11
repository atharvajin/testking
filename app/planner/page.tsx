import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest-access";
import { getPlannerData } from "@/lib/planner-data";
import { indiaToday } from "@/lib/exam-calendar";
import StudyPlanner from "@/components/StudyPlanner";
import PlannerLoading from "./loading";
import "./planner.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Study planner", description: "Plan study sessions, review mistakes and prepare for your target exams." };
export default async function PlannerPage() {
  const { data: { user } } = await getUser();
  if (!user || isGuest(user)) redirect("/login?next=/planner");
  return <Suspense fallback={<PlannerLoading/>}><PlannerContent userId={user.id}/></Suspense>;
}
async function PlannerContent({ userId }: { userId: string }) {
  const { state, context, planError } = await getPlannerData(userId);
  return <StudyPlanner initialState={state} context={context} planError={planError} initialToday={indiaToday()}/>;
}
