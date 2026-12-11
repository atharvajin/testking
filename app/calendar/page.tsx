import { publicMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import ExamCalendar from "@/components/ExamCalendar";
import { CALENDAR_EXAMS, CALENDAR_EVENTS, CALENDAR_REVIEWED_ON, DEFAULT_CALENDAR_EXAMS } from "@/lib/exam-calendar-data";
import { indiaToday, normalizeExamSelection } from "@/lib/exam-calendar";
import "./calendar.css";

export const metadata: Metadata = publicMetadata("/calendar", "Exam calendar", "Your exam dates in one place: follow multiple entrance and government exams, compare deadlines, and plan ahead.");
export const dynamic = "force-dynamic";

export default async function CalendarPage({ searchParams }: { searchParams?: Promise<{ exams?: string }> }) {
  const params = await searchParams;
  const selection = typeof params?.exams === "string" ? normalizeExamSelection(params.exams.slice(0,500).split(","), CALENDAR_EXAMS) : null;
  const override = selection && selection.length > 0;
  return <ExamCalendar exams={CALENDAR_EXAMS} events={CALENDAR_EVENTS} reviewedOn={CALENDAR_REVIEWED_ON} defaults={override ? selection : DEFAULT_CALENDAR_EXAMS} selectionOverride={!!override} initialToday={indiaToday()} />;
}
