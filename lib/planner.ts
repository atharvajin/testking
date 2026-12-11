import { addDays, dayNumber } from "@/lib/exam-calendar";

export type PlannerExam = { slug: string; name: string; calendarId?: string; examDate?: string; tentative?: boolean; sections: string[]; available: boolean };
export type PlannerPreferences = { targets: { slug: string; date: string }[]; minutes: number; days: number[] };
export type PlannerTask = { id: string; exam: string; date: string; title: string; minutes: number; kind: "mock" | "practice" | "review" | "revision"; reason: string; sourceId?: string; createdAt?: string; completed: boolean };
export type PlannerState = { preferences: PlannerPreferences; tasks: PlannerTask[]; revision: number };
export type PlannerAttempt = { id: string; testId: string; exam: string; name: string; status: string; startedAt: string; submittedAt: string | null; deadline: string };
export type PlannerPaper = { id: string; exam: string; slug: string; name: string; minutes: number; kind: string };
export type PlannerMistake = { exam: string; topic: string };
export type PlannerContext = { exams: PlannerExam[]; attempts: PlannerAttempt[]; papers: PlannerPaper[]; mistakes: PlannerMistake[]; historyAvailable: boolean; mistakesAvailable: boolean };
export const EMPTY_PLANNER: PlannerState = { preferences: { targets: [], minutes: 60, days: [1, 2, 3, 4, 5] }, tasks: [], revision: 0 };
const KINDS = ["mock", "practice", "review", "revision"];
export function validDate(value: unknown): value is string {
  return typeof value === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(value) && Number.isFinite(dayNumber(value)) && new Date(dayNumber(value) * 86400000).toISOString().slice(0, 10) === value;
}
export function weekStart(day: string) { return addDays(day, -((new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7)); }

// Planner data is user editable; it never grants access to papers, answers or accounts.
export function validatePlanner(value: unknown, exams: PlannerExam[], today: string): PlannerState {
  if (!value || typeof value !== "object" || JSON.stringify(value).length > 60000) throw Error("The saved plan is too large or unreadable.");
  const state = value as PlannerState;
  const prefs = state.preferences;
  const allowed = new Set(exams.map(exam => exam.slug));
  if (!prefs || !Array.isArray(prefs.targets) || prefs.targets.length > 5 || !Number.isInteger(prefs.minutes) || prefs.minutes < 15 || prefs.minutes > 360 || !Array.isArray(prefs.days) || !prefs.days.length || prefs.days.length > 7 || prefs.days.some(day => !Number.isInteger(day) || day < 0 || day > 6) || new Set(prefs.days).size !== prefs.days.length) throw Error("Choose up to five exams, 15–360 minutes and at least one study day.");
  if (new Set(prefs.targets.map(target => target.slug)).size !== prefs.targets.length || prefs.targets.some(target => !allowed.has(target.slug) || (target.date !== "" && !validDate(target.date)))) throw Error("Choose valid exams and target dates.");
  if (!Number.isSafeInteger(state.revision) || state.revision < 0 || !Array.isArray(state.tasks) || state.tasks.length > 84) throw Error("Keep at most 84 tasks in your planner. Remove older tasks before adding more.");
  const ids = new Set<string>();
  const tasks = state.tasks.map(task => {
    if (!task || typeof task.id !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(task.id) || ids.has(task.id) || !allowed.has(task.exam) || !validDate(task.date) || typeof task.title !== "string" || !task.title.trim() || task.title.length > 160 || !Number.isInteger(task.minutes) || task.minutes < 5 || task.minutes > 360 || !KINDS.includes(task.kind) || typeof task.completed !== "boolean" || typeof task.reason !== "string" || task.reason.length > 240 || (task.sourceId !== undefined && !/^[0-9a-f-]{36}$/i.test(task.sourceId))) throw Error("A task has invalid details. Use a title, exam, valid date and 5–360 minutes.");
    if (task.date > addDays(today, 366)) throw Error("Plan tasks within the next year.");
    ids.add(task.id);
    if (task.createdAt !== undefined && (typeof task.createdAt !== "string" || !/^20\d{2}-\d{2}-\d{2}T[0-9:.]+Z$/.test(task.createdAt) || !Number.isFinite(Date.parse(task.createdAt)))) throw Error("The session creation date is invalid.");
    return { id: task.id, exam: task.exam, date: task.date, title: task.title.trim(), minutes: task.minutes, kind: task.kind, reason: task.reason, completed: task.completed, ...(task.sourceId ? { sourceId: task.sourceId } : {}), ...(task.createdAt ? { createdAt: task.createdAt } : {}) };
  });
  return { preferences: { targets: prefs.targets.map(target => ({ slug: target.slug, date: target.date })), minutes: prefs.minutes, days: [...prefs.days] }, tasks, revision: state.revision };
}

export function activeAttempt(context: PlannerContext, exam: string, now: number) {
  return context.attempts.find(attempt => attempt.exam === exam && attempt.status === "in_progress" && Date.parse(attempt.deadline) > now);
}
export function taskCompleted(task: PlannerTask, context: PlannerContext) {
  const earliest = Math.max(Date.parse(task.date + "T00:00:00+05:30"), task.createdAt ? Date.parse(task.createdAt) : 0);
  return task.completed || (task.kind === "mock" && !!task.sourceId && context.attempts.some(attempt => attempt.testId === task.sourceId && attempt.status === "submitted" && !!attempt.submittedAt && Date.parse(attempt.submittedAt) >= earliest));
}
export function taskLink(task: PlannerTask, context: PlannerContext, now: number): { href: string; label: string } | null {
  if (task.kind === "mock") {
    const paper = context.papers.find(paper => paper.id === task.sourceId && paper.exam === task.exam);
    if (!paper) return null;
    const active = activeAttempt(context, task.exam, now);
    if (active?.testId === paper.id) return { href: "/exam/take/" + active.id, label: "Resume mock" };
    return { href: "/tests/" + paper.slug, label: "Start mock" };
  }
  if (task.kind === "review") {
    const attempt = context.attempts.find(attempt => attempt.id === task.sourceId && attempt.exam === task.exam && attempt.status === "submitted");
    return attempt ? { href: "/analysis/" + attempt.id, label: "Review result" } : context.mistakesAvailable && context.mistakes.some(mistake => mistake.exam === task.exam) ? { href: "/notebook?exam=" + task.exam, label: "Open notebook" } : null;
  }
  if (task.kind === "practice") {
    const paper = context.papers.find(paper => paper.exam === task.exam && paper.kind !== "full" && paper.minutes <= task.minutes);
    if (paper) return { href: "/tests/" + paper.slug, label: "Start practice" };
    if (context.mistakesAvailable && context.mistakes.some(mistake => mistake.exam === task.exam)) return { href: "/notebook?exam=" + task.exam, label: "Reattempt mistakes" };
  }
  return null;
}

export function weakTopics(context: PlannerContext, exam: string) {
  const counts = new Map<string, number>();
  if (context.mistakesAvailable) for (const mistake of context.mistakes.filter(mistake => mistake.exam === exam)) if (mistake.topic) counts.set(mistake.topic, (counts.get(mistake.topic) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

export function generateWeek(state: PlannerState, context: PlannerContext, start: string, today: string, makeId: () => string): PlannerTask[] {
  const tasks = [...state.tasks];
  const targets = state.preferences.targets.filter(target => !target.date || target.date >= today).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  if (!targets.length) throw Error("Choose a target exam and a future target date first.");
  let turn = 0;
  for (let offset = 0; offset < 7 && tasks.length < 84; offset++) {
    const date = addDays(start, offset);
    if (date < today || tasks.some(task => task.date === date) || !state.preferences.days.includes(new Date(date + "T00:00:00Z").getUTCDay())) continue;
    let budget = state.preferences.minutes - tasks.filter(task => task.date === date).reduce((sum, task) => sum + task.minutes, 0);
    if (budget < 15) continue;
    const eligible = targets.filter(target => !target.date || target.date >= date);
    if (!eligible.length) continue;
    const target = eligible[turn++ % eligible.length];
    const exam = context.exams.find(exam => exam.slug === target.slug)!;
    const latest = context.attempts.find(attempt => attempt.exam === exam.slug && attempt.status === "submitted");
    const weak = weakTopics(context, exam.slug)[0];
    const hasMock = tasks.some(task => task.exam === exam.slug && task.kind === "mock" && task.date >= start && task.date <= addDays(start, 6)) || context.attempts.some(attempt => attempt.exam === exam.slug && attempt.status === "submitted" && !!attempt.submittedAt && Date.parse(attempt.submittedAt) >= Date.parse(start + "T00:00:00+05:30") && Date.parse(attempt.submittedAt) < Date.parse(addDays(start, 7) + "T00:00:00+05:30"));
    const completedTests = new Set(context.attempts.filter(attempt => attempt.status === "submitted").map(attempt => attempt.testId));
    const paper = context.historyAvailable ? [...context.papers].filter(paper => paper.exam === exam.slug && paper.kind === "full" && paper.minutes <= budget).sort((a, b) => Number(completedTests.has(a.id)) - Number(completedTests.has(b.id)))[0] : undefined;
    let task: PlannerTask;
    if (!hasMock && paper) {
      task = { id: makeId(), exam: exam.slug, date, kind: "mock", title: paper.name, minutes: paper.minutes, reason: latest ? "Check your progress with a full paper that fits your study time." : "Set a baseline with an available full paper.", sourceId: paper.id, completed: false };
    } else {
      const focusIndex = tasks.filter(task => task.exam === exam.slug && task.date >= start && task.date <= addDays(start, 6) && task.kind !== "review").length;
      const useWeak = weak && focusIndex % 3 === 0;
      const topic = useWeak ? weak[0] : exam.sections[focusIndex % exam.sections.length] || "Core concepts";
      const hasPractice = context.papers.some(paper => paper.exam === exam.slug && paper.kind !== "full" && paper.minutes <= Math.min(40, budget)) || context.mistakesAvailable && context.mistakes.some(mistake => mistake.exam === exam.slug);
      task = { id: makeId(), exam: exam.slug, date, kind: hasPractice ? "practice" : "revision", title: (useWeak ? "Work on " : "Practise ") + topic, minutes: Math.min(40, budget), reason: useWeak ? `${weak[1]} recent notebook mistake${weak[1] === 1 ? "" : "s"} on this concept.` : "Rotate through this exam’s sections. Adjust the topic to match your syllabus.", completed: false };
    }
    task.createdAt = new Date().toISOString();
    tasks.push(task); budget -= task.minutes;
    if (budget >= 10 && tasks.length < 84) tasks.push({ id: makeId(), exam: exam.slug, date, kind: latest ? "review" : "revision", title: latest ? "Review " + latest.name : "Recall today’s key concepts", minutes: Math.min(20, budget), reason: latest ? "Use your latest result from this exam to choose the next improvement." : "Finish with a short, active recall session.", ...(latest ? { sourceId: latest.id } : {}), completed: false });
  }
  return tasks;
}
