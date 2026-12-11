"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Pencil, Plus, Settings2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { savePlanner } from "@/lib/planner-actions";
import { addDays, daysUntil, indiaToday } from "@/lib/exam-calendar";
import { activeAttempt, generateWeek, taskCompleted, taskLink, weakTopics, weekStart, type PlannerContext, type PlannerPreferences, type PlannerState, type PlannerTask } from "@/lib/planner";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dateLabel = (day: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(new Date(day + "T00:00:00Z"));
type Props = { initialState: PlannerState; context: PlannerContext; planError: string | null; initialToday: string; save?: typeof savePlanner };

export default function StudyPlanner({ initialState, context, planError, initialToday, save = savePlanner }: Props) {
  const [state, setState] = useState(initialState);
  const [today, setToday] = useState(initialToday);
  const [now, setNow] = useState(Date.now);
  const [start, setStart] = useState(weekStart(initialToday));
  const [day, setDay] = useState(initialToday);
  const [filter, setFilter] = useState("all");
  const [settings, setSettings] = useState(!initialState.preferences.targets.length);
  const [editing, setEditing] = useState<PlannerTask | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { const tick = () => { setToday(indiaToday()); setNow(Date.now()); }; const timer = setInterval(tick, 60000); return () => clearInterval(timer); }, []);
  const locked = pending || !!planError;
  const targets = state.preferences.targets;
  const visible = state.tasks.filter(task => filter === "all" || task.exam === filter);
  const daily = visible.filter(task => task.date === day);
  const overdue = visible.filter(task => task.date < today && !taskCompleted(task, context));
  const minutes = daily.reduce((sum, task) => sum + task.minutes, 0);
  const done = daily.filter(task => taskCompleted(task, context)).length;
  const selectedExams = context.exams.filter(exam => targets.some(target => target.slug === exam.slug));
  const calendarIds = selectedExams.flatMap(exam => exam.calendarId ? [exam.calendarId] : []);
  const calendarHref = "/calendar" + (calendarIds.length ? "?exams=" + encodeURIComponent(calendarIds.join(",")) : "");

  async function persist(next: PlannerState, success: string) {
    setPending(true); setError(""); setMessage("");
    try {
      const result = await save(next);
      if (!result.ok) { setError(result.error); return false; }
      setState(result.state); setMessage(success); return true;
    } catch { setError("Your changes were not saved. Check your connection and try again."); return false; }
    finally { setPending(false); }
  }
  async function planWeek() {
    try {
      const tasks = generateWeek(state, context, start, today, () => crypto.randomUUID());
      if (tasks.length === state.tasks.length) { setMessage("This week has no free study slots. Adjust your days, target dates or daily time."); return; }
      await persist({ ...state, tasks }, "Your weekly plan is saved. You can edit every task.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not build this week."); }
  }
  function newTask() {
    setEditing({ id: crypto.randomUUID(), exam: filter !== "all" ? filter : targets[0]?.slug ?? context.exams[0].slug, date: day, title: "", minutes: 25, kind: "revision", reason: "Added by you.", createdAt: new Date().toISOString(), completed: false });
  }
  return <div className="wrap page study-planner">
    <header className="sp-heading"><div><h1>Your study plan</h1><p>A clear next step, with time for the review that makes it stick.</p></div><Button variant="outline" onClick={() => setSettings(!settings)} aria-expanded={settings}><Settings2 data-icon="inline-start"/>Study preferences</Button></header>
    {planError && <Alert variant="destructive"><AlertTitle>Saved plan unavailable</AlertTitle><AlertDescription>{planError} <button type="button" onClick={() => window.location.reload()}>Reload planner</button></AlertDescription></Alert>}
    {(!context.historyAvailable || !context.mistakesAvailable) && <Alert><AlertTitle>Some recommendations are unavailable</AlertTitle><AlertDescription>{!context.historyAvailable && "Mock history could not load. "}{!context.mistakesAvailable && "Notebook mistakes could not load. "}Your saved tasks are still shown; missing information is not counted as zero. <button type="button" onClick={() => window.location.reload()}>Retry</button></AlertDescription></Alert>}
    <div className="sp-feedback" aria-live="polite" aria-atomic="true">{pending ? "Saving your plan…" : message}</div>
    {error && <Alert variant="destructive"><AlertTitle>Changes not saved</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
    {settings && <section className="sp-preferences" aria-labelledby="sp-preferences-title"><h2 id="sp-preferences-title">Make room for your exams</h2><p>Select up to five exams. Dates from Calendar are suggestions; choose your own preparation deadline when a date is unannounced.</p><Preferences key={JSON.stringify(state.preferences)} initial={state.preferences} context={context} today={today} disabled={locked} onSave={async preferences => { if (await persist({ ...state, preferences }, "Study preferences saved. Choose Plan this week to fill available slots.")) { setSettings(false); setFilter("all"); } }}/></section>}
    {selectedExams.length > 0 && <section className="sp-targets" aria-label="Target exams">{selectedExams.map(exam => {
      const target = targets.find(target => target.slug === exam.slug)!;
      const left = target.date ? daysUntil(target.date, today) : null;
      return <div key={exam.slug}><strong>{exam.name}</strong><span>{left === null ? "Choose a target date" : left < 0 ? "Target date passed — update preferences" : left === 0 ? "Target day" : left + " days to prepare"}</span>{target.date && <small>{dateLabel(target.date)}{exam.tentative && target.date === exam.examDate ? " · Tentative official date" : ""}</small>}</div>;
    })}<Link href={calendarHref}><CalendarDays size={17} aria-hidden="true"/>Your exam dates</Link></section>}
    <div className="sp-layout"><section className="sp-agenda" aria-labelledby="sp-agenda-title">
      <div className="sp-week-heading"><div><h2 id="sp-agenda-title">Your weekly agenda</h2><p>{dateLabel(start)} – {dateLabel(addDays(start, 6))} <span>All times in IST</span></p></div><div className="sp-week-actions"><Button variant="outline" disabled={locked || !targets.length} onClick={planWeek}>Plan this week</Button><Button disabled={locked || state.tasks.length >= 84} onClick={newTask}><Plus data-icon="inline-start"/>Add task</Button></div></div>
      <div className="sp-week-navigation"><Button variant="ghost" aria-label="Previous week" disabled={start <= addDays(weekStart(today), -56)} onClick={() => { const next = addDays(start, -7); setStart(next); setDay(next); }}><ArrowLeft/></Button><Button variant="ghost" onClick={() => { setStart(weekStart(today)); setDay(today); }}>Today</Button><label className="sp-exam-filter">Exam<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All exams</option>{context.exams.filter(exam => targets.some(target => target.slug === exam.slug) || state.tasks.some(task => task.exam === exam.slug)).map(exam => <option key={exam.slug} value={exam.slug}>{exam.name}</option>)}</select></label><Button variant="ghost" aria-label="Next week" disabled={start >= addDays(weekStart(today), 49)} onClick={() => { const next = addDays(start, 7); setStart(next); setDay(next); }}><ArrowRight/></Button></div>
      <div className="sp-days" aria-label="Choose a study day">{Array.from({ length: 7 }, (_, index) => addDays(start, index)).map(date => {
        const tasks = visible.filter(task => task.date === date);
        return <button type="button" key={date} aria-pressed={day === date} aria-current={date === today ? "date" : undefined} onClick={() => setDay(date)}><span>{dateLabel(date, { weekday: "short" })}</span><b>{dateLabel(date, { day: "numeric" })}</b><small>{tasks.length ? tasks.reduce((sum, task) => sum + task.minutes, 0) + " min" : "Free"}</small></button>;
      })}</div>
      <div className="sp-day-heading"><div><h3>{day === today ? "Today" : dateLabel(day, { weekday: "long", day: "numeric", month: "short" })}</h3><p>{daily.length ? `${done} of ${daily.length} done · ${minutes} minutes planned` : "A little space to move forward."}</p></div><Clock3 size={20} aria-hidden="true"/></div>
      {minutes > state.preferences.minutes && <p className="sp-budget-warning" role="status">This day exceeds your {state.preferences.minutes}-minute budget. Edit or move a task to make room.</p>}
      {daily.length ? <ol className="sp-tasks">{daily.map(task => {
        const completed = taskCompleted(task, context);
        const automatic = completed && !task.completed;
        const link = taskLink(task, context, now);
        return <li key={task.id} data-completed={completed}><input type="checkbox" checked={completed} disabled={locked || automatic} aria-label={automatic ? task.title + " completed from your mock submission" : "Mark " + task.title + (completed ? " incomplete" : " complete")} onChange={() => persist({ ...state, tasks: state.tasks.map(item => item.id === task.id ? { ...item, completed: !completed } : item) }, completed ? "Task reopened." : "Task completed.")}/><div className="sp-task-body"><div className="sp-task-meta"><span>{context.exams.find(exam => exam.slug === task.exam)?.name}</span><span>{task.kind}</span><span>{task.minutes} min</span></div><h4>{task.title}</h4><p>{automatic ? "Completed from your submitted mock." : task.reason}</p><div className="sp-task-actions">{link && !completed && <Link className="sp-task-launch" href={link.href}>{link.label}</Link>}<Button variant="ghost" onClick={() => setEditing(task)} disabled={locked} aria-label={"Edit " + task.title}><Pencil data-icon="inline-start"/>Edit / move</Button><Button variant="ghost" disabled={locked} aria-label={"Remove " + task.title} onClick={() => persist({ ...state, tasks: state.tasks.filter(item => item.id !== task.id) }, "Task removed.")}><Trash2/></Button></div></div></li>;
      })}</ol> : <div className="sp-empty"><CalendarDays size={30} aria-hidden="true"/><h4>{targets.length ? "Give this day a useful next step" : "Start with the exams you’re preparing for"}</h4><p>{targets.length ? "Add your own session, or build a week around your available time and recent practice." : "Set your target exams and study time, then build a schedule you can adjust."}</p><Button variant="outline" disabled={locked} onClick={() => targets.length ? newTask() : setSettings(true)}>{targets.length ? "Add a study session" : "Choose target exams"}</Button></div>}
      {editing && <section className="sp-task-editor" aria-labelledby="sp-edit-title"><h3 id="sp-edit-title">{state.tasks.some(task => task.id === editing.id) ? "Edit study session" : "Add study session"}</h3><TaskEditor key={editing.id} task={editing} context={context} today={today} disabled={locked} onCancel={() => setEditing(null)} onSave={async task => { const tasks = state.tasks.some(item => item.id === task.id) ? state.tasks.map(item => item.id === task.id ? task : item) : [...state.tasks, task]; if (await persist({ ...state, tasks }, "Study session saved.")) { setEditing(null); setDay(task.date); setStart(weekStart(task.date)); } }}/></section>}
    </section><aside className="sp-insights" aria-label="What to work on next">
      {overdue.length > 0 && <section className="sp-carryover"><h2>Make room for unfinished work</h2><p>{overdue.length} past session{overdue.length === 1 ? " needs" : "s need"} another time. Move them individually so today stays realistic.</p>{overdue.slice(0, 3).map(task => <button type="button" key={task.id} disabled={locked} onClick={() => setEditing(task)}><span>{task.title}</span><small>{dateLabel(task.date)} · {task.minutes} min</small><Pencil size={15} aria-hidden="true"/></button>)}</section>}
      <section><h2>Focus for your next session</h2>{selectedExams.length ? selectedExams.map(exam => {
        const active = activeAttempt(context, exam.slug, now);
        const weak = weakTopics(context, exam.slug)[0];
        const latest = context.attempts.find(attempt => attempt.exam === exam.slug && attempt.status === "submitted");
        const full = context.papers.find(paper => paper.exam === exam.slug && paper.kind === "full");
        return <div key={exam.slug} className="sp-focus"><h3>{exam.name}</h3><p>{!context.mistakesAvailable ? "Weak-topic recommendations are unavailable." : weak ? `${weak[0]}: ${weak[1]} recent notebook mistake${weak[1] === 1 ? "" : "s"}.` : context.historyAvailable && latest ? "No recent notebook mistakes loaded for this exam. Rotate through its sections." : "Build a baseline, then use your results to choose the next focus."}</p>{active ? <Link href={"/exam/take/" + active.id}>Resume {active.name}</Link> : latest ? <Link href={"/analysis/" + latest.id}>Review latest {exam.name} result</Link> : exam.available ? <Link href={"/" + exam.slug + "-mock-test"}>Find a {exam.name} mock</Link> : <p className="small">Mocks are not available here yet. Add revision sessions using your own materials.</p>}{full && full.minutes > state.preferences.minutes && <p className="small">A full mock needs {full.minutes} minutes. Reserve a longer session before scheduling one.</p>}</div>;
      }) : <p>Choose your target exams to see relevant next steps.</p>}<p className="sp-data-note">Suggestions use up to 200 recent attempts and 300 notebook mistakes. Progress is kept separate for each exam.</p></section>
      <section className="sp-calendar-note"><CalendarDays size={22} aria-hidden="true"/><h2>Prepare around the dates that matter</h2><p>Keep applications, admit cards and exam days in Calendar. Your study sessions stay here.</p><Link href={calendarHref}>Open Calendar for your exams</Link></section>
    </aside></div>
    <p className="sp-save-note">{state.revision ? "Saved to your account. Open Planner on another device to continue." : "Save your preferences to keep your plan across devices."} Completed mocks are recognised automatically; revision sessions are marked by you.</p>
    {state.tasks.some(task => task.date < today && taskCompleted(task, context)) && <Button variant="ghost" disabled={locked} onClick={() => persist({ ...state, tasks: state.tasks.filter(task => task.date >= today || !taskCompleted(task, context)) }, "Completed past sessions removed from your planner. Your exam results are unchanged.")}>Clear completed past sessions</Button>}
  </div>;
}

function Preferences({ initial, context, today, disabled, onSave }: { initial: PlannerPreferences; context: PlannerContext; today: string; disabled: boolean; onSave: (preferences: PlannerPreferences) => Promise<void> }) {
  const [draft, setDraft] = useState(initial);
  return <form onSubmit={event => { event.preventDefault(); void onSave(draft); }}><FieldGroup><FieldSet><FieldLegend>Target exams</FieldLegend><div className="sp-exam-choices">{context.exams.map(exam => {
    const target = draft.targets.find(target => target.slug === exam.slug);
    return <label key={exam.slug}><input type="checkbox" checked={!!target} disabled={disabled || (!target && draft.targets.length >= 5)} onChange={() => setDraft({ ...draft, targets: target ? draft.targets.filter(item => item.slug !== exam.slug) : [...draft.targets, { slug: exam.slug, date: exam.examDate ?? "" }] })}/>{exam.name}</label>;
  })}</div></FieldSet>{draft.targets.length > 0 && <div className="sp-form-grid">{draft.targets.map(target => <Field key={target.slug}><FieldLabel htmlFor={"target-" + target.slug}>{context.exams.find(exam => exam.slug === target.slug)?.name} target date</FieldLabel><Input id={"target-" + target.slug} type="date" min={today} max={addDays(today, 366)} value={target.date} disabled={disabled} onChange={event => setDraft({ ...draft, targets: draft.targets.map(item => item.slug === target.slug ? { ...item, date: event.target.value } : item) })}/></Field>)}</div>}<Field><FieldLabel htmlFor="sp-minutes">Study time per available day</FieldLabel><div className="sp-minutes-input"><Input id="sp-minutes" type="number" min={15} max={360} step={5} value={draft.minutes} disabled={disabled} onChange={event => setDraft({ ...draft, minutes: Number(event.target.value) })}/><span>minutes</span></div></Field><FieldSet><FieldLegend>Study days</FieldLegend><div className="sp-day-choices">{[1, 2, 3, 4, 5, 6, 0].map(index => <label key={index}><input type="checkbox" checked={draft.days.includes(index)} disabled={disabled} onChange={() => setDraft({ ...draft, days: draft.days.includes(index) ? draft.days.filter(day => day !== index) : [...draft.days, index] })}/>{DAYS[index]}</label>)}</div></FieldSet><Button type="submit" disabled={disabled || !draft.days.length || !draft.targets.length}>Save preferences</Button></FieldGroup></form>;
}

function TaskEditor({ task, context, today, disabled, onCancel, onSave }: { task: PlannerTask; context: PlannerContext; today: string; disabled: boolean; onCancel: () => void; onSave: (task: PlannerTask) => Promise<void> }) {
  const [draft, setDraft] = useState(task);
  return <form onSubmit={event => { event.preventDefault(); void onSave(draft); }}><FieldGroup><Field><FieldLabel htmlFor="sp-task-title">Session title</FieldLabel><Input id="sp-task-title" required maxLength={160} value={draft.title} autoFocus disabled={disabled} placeholder="e.g. Decision Making: review three caselets" onChange={event => setDraft({ ...draft, title: event.target.value })}/></Field><div className="sp-form-grid"><Field><FieldLabel htmlFor="sp-task-exam">Exam</FieldLabel><select id="sp-task-exam" value={draft.exam} disabled={disabled} onChange={event => setDraft({ ...draft, exam: event.target.value, sourceId: undefined })}>{context.exams.map(exam => <option key={exam.slug} value={exam.slug}>{exam.name}</option>)}</select></Field><Field><FieldLabel htmlFor="sp-task-kind">Session type</FieldLabel><select id="sp-task-kind" value={draft.kind} disabled={disabled} onChange={event => setDraft({ ...draft, kind: event.target.value as PlannerTask["kind"], sourceId: undefined })}>{["revision", "practice", "review", "mock"].map(kind => <option key={kind} value={kind}>{kind[0].toUpperCase() + kind.slice(1)}</option>)}</select></Field><Field><FieldLabel htmlFor="sp-task-date">Date</FieldLabel><Input id="sp-task-date" type="date" required max={addDays(today, 366)} value={draft.date} disabled={disabled} onChange={event => setDraft({ ...draft, date: event.target.value })}/></Field><Field><FieldLabel htmlFor="sp-task-minutes">Minutes</FieldLabel><Input id="sp-task-minutes" type="number" required min={5} max={360} value={draft.minutes} disabled={disabled} onChange={event => setDraft({ ...draft, minutes: Number(event.target.value) })}/></Field></div>{draft.kind === "mock" && <Field><FieldLabel htmlFor="sp-task-paper">Available paper (optional)</FieldLabel><select id="sp-task-paper" value={draft.sourceId ?? ""} disabled={disabled} onChange={event => { const paper = context.papers.find(paper => paper.id === event.target.value); setDraft({ ...draft, sourceId: paper?.id, ...(paper ? { minutes: paper.minutes, title: paper.name } : {}) }); }}><option value="">A mock using my own materials</option>{context.papers.filter(paper => paper.exam === draft.exam).map(paper => <option key={paper.id} value={paper.id}>{paper.name} · {paper.minutes} minutes</option>)}</select></Field>}<div className="sp-editor-actions"><Button type="submit" disabled={disabled}><Check data-icon="inline-start"/>Save session</Button><Button variant="ghost" disabled={disabled} onClick={onCancel}>Cancel</Button></div></FieldGroup></form>;
}
