export type ExamCategory = "Management" | "College entrance" | "Government";
export type Milestone = "notification" | "registration" | "admit-card" | "exam" | "result" | "other";
export type CalendarExam = { id: string; name: string; shortName: string; category: ExamCategory; description: string; searchTerms: string; color: string; officialUrl: string };
// Month/quarter estimates use precision: "window". An endDate alone represents
// a dated multi-day milestone and continues to cover each of those days.
export type CalendarEvent = { id: string; examId: string; title: string; kind: Milestone; date: string; endDate?: string; precision?: "window"; tentative?: boolean; note?: string; sourceUrl: string; sourceLabel: string };
export const MILESTONE_LABELS: Record<Milestone,string> = { notification: "Notification", registration: "Registration", "admit-card": "Admit card", exam: "Exam day", result: "Result", other: "Update" };
export const TRACKED_MILESTONES: Milestone[] = ["notification","registration","admit-card","exam","result"];
export const SELECTION_KEY = "testking:calendar:exams:v1";

export function indiaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
}
export function dayNumber(date: string): number { return Date.parse(date + "T00:00:00Z") / 86400000; }
export function addDays(date: string, days: number): string { return new Date((dayNumber(date) + days) * 86400000).toISOString().slice(0,10); }
export function daysUntil(date: string, today: string): number { return dayNumber(date) - dayNumber(today); }
export function countdown(date: string, today: string): string {
  const days = daysUntil(date,today);
  return days === 0 ? "Today" : days === 1 ? "1 day to go" : days > 0 ? `${days} days to go` : `${-days} day${days === -1 ? "" : "s"} ago`;
}
export function monthDays(month: string): string[] {
  const first = month + "-01";
  const offset = (new Date(first+"T00:00:00Z").getUTCDay()+6)%7;
  return Array.from({length:42},(_,i)=>addDays(first,i-offset));
}
export function shiftMonth(month: string, delta: number): string {
  const [year,number]=month.split("-").map(Number);
  return new Date(Date.UTC(year,number-1+delta,1)).toISOString().slice(0,7);
}
export function isCalendarWindow(event: CalendarEvent): boolean { return event.precision === "window"; }
export function eventOnDay(event: CalendarEvent, day: string): boolean { return !isCalendarWindow(event) && event.date <= day && (event.endDate ?? event.date) >= day; }
export function sortedEvents(events: CalendarEvent[]): CalendarEvent[] { return [...events].sort((a,b)=>a.date.localeCompare(b.date)||a.examId.localeCompare(b.examId)||a.id.localeCompare(b.id)); }
export function normalizeExamSelection(value: unknown, exams: CalendarExam[]): string[] | null {
  if (!Array.isArray(value)) return null;
  const valid = new Set(exams.map(exam=>exam.id));
  return [...new Set(value.filter((id): id is string => typeof id === "string" && valid.has(id)))];
}
export function pendingMilestones(examId: string, events: CalendarEvent[]): Milestone[] {
  return TRACKED_MILESTONES.filter(kind=>!events.some(event=>event.examId===examId && event.kind===kind && !isCalendarWindow(event)));
}
function escapeIcs(value: string): string { return value.replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;"); }
function foldIcs(line: string): string {
  const encoder = new TextEncoder();
  let result="",part="",bytes=0;
  for (const character of line) {
    const size=encoder.encode(character).length;
    if (bytes+size>75) { result+=part+"\r\n";part=" ";bytes=1; }
    part+=character;bytes+=size;
  }
  return result+part;
}
export function calendarIcs(events: CalendarEvent[], exams: CalendarExam[], now = new Date()): string {
  const names=new Map(exams.map(exam=>[exam.id,exam.name]));
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//ILoveMocks//Exam Calendar//EN","CALSCALE:GREGORIAN","X-WR-CALNAME:ILoveMocks Exam Calendar"];
  const stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
  for (const event of sortedEvents(events.filter(event=>!isCalendarWindow(event)))) {
    lines.push("BEGIN:VEVENT",`UID:${event.id}@calendar.testking`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${event.date.replaceAll("-","")}`,`DTEND;VALUE=DATE:${addDays(event.endDate??event.date,1).replaceAll("-","")}`,`SUMMARY:${escapeIcs(`${names.get(event.examId)??event.examId}: ${event.title}`)}`,`DESCRIPTION:${escapeIcs(`${event.tentative?"Tentative schedule. ":""}${event.note??""}\nOfficial source: ${event.sourceUrl}\nThis export is a snapshot, not a live subscription.`)}`,`URL:${event.sourceUrl}`,`STATUS:${event.tentative?"TENTATIVE":"CONFIRMED"}`,"END:VEVENT");
  }
  return [...lines,"END:VCALENDAR"].map(foldIcs).join("\r\n")+"\r\n";
}
