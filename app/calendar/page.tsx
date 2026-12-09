import { publicMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import ExamCalendar from "@/components/ExamCalendar";
import { CALENDAR_EXAMS, CALENDAR_EVENTS, CALENDAR_REVIEWED_ON, DEFAULT_CALENDAR_EXAMS } from "@/lib/exam-calendar-data";
import { indiaToday } from "@/lib/exam-calendar";
import "./calendar.css";

export const metadata: Metadata = { ...publicMetadata("/calendar"), title: "Exam calendar", description: "Your exam dates in one place: follow multiple entrance and government exams, compare deadlines, and plan ahead." };
export const dynamic = "force-dynamic";

export default function CalendarPage() {
  return <ExamCalendar exams={CALENDAR_EXAMS} events={CALENDAR_EVENTS} reviewedOn={CALENDAR_REVIEWED_ON} defaults={DEFAULT_CALENDAR_EXAMS} initialToday={indiaToday()} />;
}
