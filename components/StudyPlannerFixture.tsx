"use client";
import { useEffect, useState } from "react";
import StudyPlanner from "@/components/StudyPlanner";
import { EMPTY_PLANNER, generateWeek, weekStart, type PlannerContext, type PlannerState } from "@/lib/planner";
import { addDays } from "@/lib/exam-calendar";

const id = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
export default function StudyPlannerFixture({ today, empty = false, failure = false }: { today: string; empty?: boolean; failure?: boolean }) {
  const context: PlannerContext = {
    exams: [{ slug: "snap", name: "SNAP", sections: ["General English", "Reasoning", "Quantitative Aptitude"], available: true, calendarId: "snap-2026", examDate: addDays(today, 7) }, { slug: "xat", name: "XAT", sections: ["Decision Making", "General Knowledge", "Verbal Ability", "Quantitative Aptitude & DI"], available: true, calendarId: "xat-2027", examDate: addDays(today, 23) }, { slug: "neet", name: "NEET UG", available: false, sections: ["Core concepts"], calendarId: "neet-2027" }],
    attempts: [{ id: id(1), testId: id(2), exam: "snap", name: "SNAP Mock 1", status: "submitted", startedAt: today + "T00:00:00Z", submittedAt: today + "T01:00:00Z", deadline: today + "T01:00:00Z" }, { id: id(3), testId: id(4), exam: "xat", name: "Expired XAT attempt", status: "in_progress", startedAt: "2026-01-01T00:00:00Z", submittedAt: null, deadline: "2026-01-01T03:00:00Z" }],
    papers: [{ id: id(2), exam: "snap", name: "SNAP Mock 1", slug: "snap-mock-1", minutes: 60, kind: "full" }, { id: id(4), exam: "xat", name: "XAT practice mock", slug: "xat-practice", minutes: 180, kind: "full" }],
    mistakes: [{ exam: "xat", topic: "Decision Making" }, { exam: "xat", topic: "Decision Making" }, { exam: "snap", topic: "Percentages" }], historyAvailable: !failure, mistakesAvailable: !failure,
  };
  const base: PlannerState = { preferences: { targets: [{ slug: "xat", date: addDays(today, 23) }, { slug: "snap", date: addDays(today, 7) }], minutes: 60, days: [0, 1, 2, 3, 4, 5, 6] }, tasks: [], revision: 1 };
  const [initial, setInitial] = useState<PlannerState | null>(null);
  useEffect(() => {
    const key = "ilovemocks:planner-ui-fixture:" + (empty ? "empty" : "saved");
    try { const saved = localStorage.getItem(key); if (saved) { setInitial(JSON.parse(saved)); return; } } catch { /* Fixture storage is optional. */ }
    const state = empty ? EMPTY_PLANNER : { ...base, tasks: generateWeek(base, context, weekStart(today), today, () => crypto.randomUUID()) };
    setInitial(state);
  // This is an isolated, development-only fixture, never an account or backend write.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!initial) return <p className="wrap page">Loading synthetic planner fixture…</p>;
  return <StudyPlanner initialState={initial} context={context} planError={null} initialToday={today} save={async state => {
    if (failure) return { ok: false, error: "Synthetic save failure. Your previous plan is safe." };
    const next = { ...state as PlannerState, revision: (state as PlannerState).revision + 1 };
    localStorage.setItem("ilovemocks:planner-ui-fixture:" + (empty ? "empty" : "saved"), JSON.stringify(next));
    return { ok: true, state: next };
  }}/>;
}
