"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { calendarIcs, countdown, daysUntil, eventOnDay, indiaToday, isCalendarWindow, MILESTONE_LABELS, monthDays, normalizeExamSelection, pendingMilestones, SELECTION_KEY, shiftMonth, sortedEvents, type CalendarEvent, type CalendarExam, type ExamCategory, type Milestone } from "@/lib/exam-calendar";

const CATEGORIES: (ExamCategory | "All")[] = ["All","Management","College entrance","Government"];
const DAY_NAMES = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const dateLabel = (date: string, options: Intl.DateTimeFormatOptions = {day:"numeric",month:"short",year:"numeric"}) => new Intl.DateTimeFormat("en-IN",{...options,timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));

function CalendarIcon({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 11h18m-14 4h3m4 0h3m-10 3h3"/></svg>;
}

function EventCard({ event, exam, today, compact = false }: { event: CalendarEvent; exam: CalendarExam; today: string; compact?: boolean }) {
  const days=daysUntil(event.date,today);
  return <article className={`cal-event-card cal-color-${exam.color}${compact ? " cal-event-compact" : ""}`}>
    <div className="cal-event-top"><span className="cal-exam-badge">{exam.shortName}</span><span className={`cal-countdown${days>=0 && days<=7 ? " cal-urgent" : ""}`}>{countdown(event.date,today)}</span></div>
    <h3>{event.title}</h3>
    <div className="cal-event-meta"><span>{MILESTONE_LABELS[event.kind]}</span><time dateTime={event.date}>{dateLabel(event.date)}</time>{event.tentative && <span className="cal-tentative">Tentative</span>}</div>
    {!compact && event.note && <p>{event.note}</p>}
    <a href={event.sourceUrl} target="_blank" rel="noreferrer" className="cal-source">{compact ? "Official source" : event.sourceLabel} <span aria-hidden="true">↗</span></a>
  </article>;
}

function WindowCard({ event, exam }: { event: CalendarEvent; exam: CalendarExam }) {
  return <article className={`cal-event-card cal-color-${exam.color}`} aria-label={`${exam.name} scheduling window`}>
    <div className="cal-event-top"><span className="cal-exam-badge">{exam.name}</span><span className="cal-tentative">Exact dates awaited</span></div>
    <h3>{event.title}</h3>
    <p>
      <time dateTime={event.date}>{dateLabel(event.date,{month:"short",year:"numeric"})}</time>
      {event.endDate&&<> – <time dateTime={event.endDate}>{dateLabel(event.endDate,{month:"short",year:"numeric"})}</time></>}
    </p>
    <p>{event.note}</p>
    <a href={event.sourceUrl} target="_blank" rel="noreferrer" className="cal-source">Check official schedule ↗</a>
  </article>;
}

export default function ExamCalendar({ exams, events, reviewedOn, defaults, initialToday, selectionOverride = false, practiceLinks = [] }: { exams: CalendarExam[]; events: CalendarEvent[]; reviewedOn: string; defaults: string[]; initialToday: string; selectionOverride?: boolean; practiceLinks?: { slug: string; href: string }[] }) {
  const [selected,setSelected]=useState(defaults);
  const [loaded,setLoaded]=useState(false);
  const [today,setToday]=useState(initialToday);
  const [month,setMonth]=useState(initialToday.slice(0,7));
  const [day,setDay]=useState(initialToday);
  const [category,setCategory]=useState<ExamCategory | "All">("All");
  const [query,setQuery]=useState("");
  const [kind,setKind]=useState<Milestone | "all">("all");
  const [view,setView]=useState<"month" | "agenda">("month");
  const [pickerOpen,setPickerOpen]=useState(false);
  const [exportMessage,setExportMessage]=useState("");
  const [dayOpen,setDayOpen]=useState(false);
  const boardRef=useRef<HTMLElement>(null);
  useEffect(()=>{
    try {
      const saved=localStorage.getItem(SELECTION_KEY);
      if (!selectionOverride && saved!==null) { const selection=normalizeExamSelection(JSON.parse(saved),exams); if (selection) setSelected(selection); }
    } catch { /* The calendar still works when browser storage is unavailable. */ }
    setLoaded(true);
  },[exams,selectionOverride]);
  useEffect(()=>{ if (loaded) { try { localStorage.setItem(SELECTION_KEY,JSON.stringify(selected)); } catch { /* Device preferences are optional. */ } } },[selected,loaded]);
  useEffect(()=>{ const tick=()=>setToday(indiaToday()); tick(); const interval=setInterval(tick,60000); return ()=>clearInterval(interval); },[]);
  useEffect(()=>{
    if (!dayOpen) return;
    const onKey=(event:KeyboardEvent)=>{ if (event.key==="Escape") setDayOpen(false); };
    document.addEventListener("keydown",onKey);
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return ()=>{ document.removeEventListener("keydown",onKey); document.body.style.overflow=previousOverflow; };
  },[dayOpen]);
  const examMap=useMemo(()=>new Map(exams.map(exam=>[exam.id,exam])),[exams]);
  const followed=useMemo(()=>exams.filter(exam=>selected.includes(exam.id)),[exams,selected]);
  const selectedEvents=useMemo(()=>sortedEvents(events.filter(event=>selected.includes(event.examId))),[events,selected]);
  const datedEvents=useMemo(()=>selectedEvents.filter(event=>!isCalendarWindow(event)),[selectedEvents]);
  const windows=useMemo(()=>selectedEvents.filter(event=>isCalendarWindow(event) && (event.endDate??event.date)>=today),[selectedEvents,today]);
  const filtered=useMemo(()=>datedEvents.filter(event=>kind==="all" || event.kind===kind),[datedEvents,kind]);
  const upcoming=useMemo(()=>filtered.filter(event=>(event.endDate??event.date)>=today),[filtered,today]);
  const next=upcoming[0];
  const monthEvents=useMemo(()=>filtered.filter(event=>event.date.slice(0,7)<=month && (event.endDate??event.date).slice(0,7)>=month),[filtered,month]);
  const gridDays=useMemo(()=>monthDays(month),[month]);
  const eventsByDay=useMemo(()=>new Map(gridDays.map(date=>[date,filtered.filter(event=>eventOnDay(event,date))])),[gridDays,filtered]);
  const dayEvents=filtered.filter(event=>eventOnDay(event,day));
  const searchable=query.trim().toLowerCase();
  const matchingExams=exams.filter(exam=>(category==="All"||exam.category===category) && `${exam.name} ${exam.description} ${exam.searchTerms}`.toLowerCase().includes(searchable));
  const awaiting=followed.map(exam=>({exam,milestones:pendingMilestones(exam.id,events)})).filter(item=>item.milestones.length);
  const soon=datedEvents.filter(event=>daysUntil(event.date,today)>=0 && daysUntil(event.date,today)<=30).length;
  const toggle=(id:string)=>setSelected(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id]);
  const scrollTo=(element:HTMLElement|null)=>element?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  const jump=(date:string)=>{setMonth(date.slice(0,7));setDay(date);scrollTo(boardRef.current);};
  const chooseDay=(date:string)=>{setDay(date);if(date.slice(0,7)!==month)setMonth(date.slice(0,7));setDayOpen(true);};
  const move=(delta:number)=>{const nextMonth=shiftMonth(month,delta);setMonth(nextMonth);setDay(nextMonth+"-01");};
  const exportCalendar=()=>{
    const exported=datedEvents.filter(event=>(event.endDate??event.date)>=today);
    const blob=new Blob([calendarIcs(exported,exams)],{type:"text/calendar;charset=utf-8"});
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download="ilovemocks-exam-calendar.ics";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    setExportMessage(`Exported ${exported.length} upcoming dates. This file is a snapshot, not a live subscription.`);
  };
  return <div className="cal-page wrap">
    <section className="cal-hero" aria-labelledby="calendar-title">
      <div className="cal-hero-copy"><h1 id="calendar-title">Exam calendar</h1><p>Follow your exams and keep application deadlines, admit cards, attempts and results in one place.</p><div className="cal-hero-facts"><span><b>{followed.length}</b> exams followed</span><span><b>{soon}</b> dates in the next 30 days</span><span>India time · IST</span></div></div>
      <div className="cal-next-card">
          <div className="cal-next-label">Next milestone</div>
          {next ? (
            <>
              <div className="cal-next-content">
                <div className="cal-date-tile">
                  <span>{dateLabel(next.date, { month: "short" })}</span>
                  <b>{dateLabel(next.date, { day: "numeric" })}</b>
                </div>
                <div>
                  <span className={`cal-exam-badge cal-color-${examMap.get(next.examId)!.color}`}>
                    {examMap.get(next.examId)!.name}
                  </span>
                  <h2>{next.title}</h2>
                  <p>{next.tentative ? "Tentative · " : ""}{countdown(next.date, today)}</p>
                </div>
              </div>
              <button className="cal-next-jump" onClick={() => jump(next.date)}>
                Find it on my calendar <span aria-hidden="true">↗</span>
              </button>
            </>
          ) : (
            <div className="cal-next-empty">
              <CalendarIcon />
              <h2>{selected.length ? "Room for what’s next." : "Start with your exams."}</h2>
              <p>{selected.length ? "No upcoming verified date matches your filters." : "Select one or more exams below."}</p>
            </div>
          )}
      </div>
    </section>
    <div className="cal-workspace">
      <aside className={`cal-picker${pickerOpen?" cal-picker-open":""}`} aria-labelledby="calendar-exams-title">
        <div className="cal-picker-heading"><div><span className="cal-eyebrow">MAKE IT YOURS</span><h2 id="calendar-exams-title">Your exam shortlist</h2></div><button className="cal-picker-toggle" aria-expanded={pickerOpen} aria-controls="calendar-exam-options" onClick={()=>setPickerOpen(!pickerOpen)}>{pickerOpen?"Hide":"Choose exams"} <span aria-hidden="true">{pickerOpen?"−":"+"}</span></button></div>
        <div className="cal-picker-content" id="calendar-exam-options">
          <p className="cal-small">Pick as many as you like.</p>
          <label className="cal-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input aria-label="Search exams or colleges" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Exam, college or career…" type="search"/></label>
          <div className="cal-categories" aria-label="Exam categories">{CATEGORIES.map(value=><button key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value}</button>)}</div>
          <div className="cal-picker-actions"><button onClick={()=>setSelected(current=>[...new Set([...current,...matchingExams.map(exam=>exam.id)])])}>Select visible</button><button disabled={!selected.length} onClick={()=>setSelected([])}>Clear all</button></div>
          <div className="cal-exam-options">{matchingExams.length ? matchingExams.map(exam=><label key={exam.id} className={`cal-exam-choice cal-color-${exam.color}${selected.includes(exam.id)?" is-followed":""}`}><input type="checkbox" checked={selected.includes(exam.id)} onChange={()=>toggle(exam.id)}/><span className="cal-exam-dot"/><span><b>{exam.name}</b><small>{exam.description}</small></span><span className="cal-choice-check" aria-hidden="true">✓</span></label>) : <p className="cal-picker-empty">No exams match “{query}”. Try a shorter name or another category.</p>}</div>
          <p className="cal-device-note">Your shortlist is saved on this browser.</p>
        </div>
      </aside>
      <div className="cal-main-column">
        {windows.length>0&&<section className="cal-windows" aria-labelledby="calendar-window-title">
          <div className="cal-section-heading"><h2 id="calendar-window-title">Tentative exam windows</h2><p>Broad scheduling windows, not individual exam days. These stay out of day cells, countdowns and calendar exports.</p></div>
          {windows.map(event=><WindowCard key={event.id} event={event} exam={examMap.get(event.examId)!}/>)}
        </section>}
        <section ref={boardRef} className="cal-board" aria-labelledby="calendar-month-title">
          <div className="cal-board-toolbar"><div className="cal-month-switch"><button aria-label="Previous month" onClick={()=>move(-1)}>‹</button><h2 id="calendar-month-title">{dateLabel(month+"-01",{month:"long",year:"numeric"})}</h2><button aria-label="Next month" onClick={()=>move(1)}>›</button><button className="cal-today" onClick={()=>jump(today)}>Today</button></div><div className="cal-view-switch" aria-label="Calendar view"><button aria-pressed={view==="month"} onClick={()=>setView("month")}>Month</button><button aria-pressed={view==="agenda"} onClick={()=>setView("agenda")}>Agenda</button></div></div>
          <div className="cal-following" aria-label="Following exams">{followed.length ? followed.map(exam=><button className={`cal-follow-chip cal-color-${exam.color}`} key={exam.id} aria-label={`Unfollow ${exam.name}`} onClick={()=>toggle(exam.id)}><span className="cal-exam-dot"/>{exam.shortName}<span aria-hidden="true">×</span></button>) : <span className="cal-small">Choose exams to bring your calendar to life.</span>}</div>
          {followed.some(exam=>practiceLinks.some(link=>link.slug===exam.id.replace(/-20\d{2}$/, "")))&&<nav className="cal-following" aria-label="Related exam pages">{followed.flatMap(exam=>{const link=practiceLinks.find(link=>link.slug===exam.id.replace(/-20\d{2}$/, ""));return link?[<Link className="cal-follow-chip" key={exam.id} href={link.href}>Explore {exam.shortName} practice →</Link>]:[];})}</nav>}
          <div className="cal-filter-row"><label>Show <select aria-label="Filter event type" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="all">All milestones</option>{Object.entries(MILESTONE_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><span>{monthEvents.length} event{monthEvents.length===1?"":"s"} this month</span></div>
          {view==="month" ? <div className="cal-month-grid" role="group" aria-label="Month dates">
            {DAY_NAMES.map(name=><div className="cal-weekday" key={name}>{name}</div>)}
            {gridDays.map(date=>{const items=eventsByDay.get(date)??[];return <button key={date} className={`cal-day${date.slice(0,7)!==month?" cal-outside":""}${date===today?" cal-is-today":""}${date===day?" cal-is-selected":""}${date<today?" cal-past":""}`} aria-label={`${dateLabel(date,{weekday:"long",day:"numeric",month:"long",year:"numeric"})}, ${items.length} events`} aria-pressed={date===day} aria-current={date===today?"date":undefined} onClick={()=>chooseDay(date)}><span className="cal-day-number">{Number(date.slice(-2))}</span><span className="cal-day-events">{items.slice(0,2).map(event=><span className={`cal-day-event cal-color-${examMap.get(event.examId)!.color}`} key={event.id}><span className="cal-exam-dot"/><span className="cal-event-short">{examMap.get(event.examId)!.shortName} · {event.title}</span></span>)}{items.length>2 && <span className="cal-more">+{items.length-2}<span className="cal-more-word"> more</span></span>}</span></button>;})}
          </div> : <div className="cal-agenda" aria-label="Monthly agenda">{monthEvents.length ? monthEvents.map(event=><div className="cal-agenda-row" key={event.id}><button className="cal-agenda-date" onClick={()=>{jump(event.date);setView("month");}} aria-label={`Show ${dateLabel(event.date)} on calendar`}><b>{dateLabel(event.date,{day:"numeric"})}</b><span>{dateLabel(event.date,{weekday:"short"})}</span></button><EventCard event={event} exam={examMap.get(event.examId)!} today={today}/></div>) : <div className="cal-empty"><CalendarIcon/><h3>No dates here yet.</h3><p>Try another month, add more exams, or check the unverified dates below.</p>{next && <button className="btn btn-quiet btn-sm" onClick={()=>jump(next.date)}>Jump to next event</button>}</div>}</div>}
          <div className="cal-board-footer"><span><i className="cal-today-key"/>Today</span><span><i className="cal-selected-key"/>Selected day</span><span>Tap a date to see the details</span></div>
        </section>
        <div className="cal-lower-grid">
          <section className="cal-upcoming-panel" aria-labelledby="calendar-upcoming-title"><div className="cal-section-heading"><span className="cal-eyebrow">KEEP THESE CLOSE</span><h2 id="calendar-upcoming-title">Coming up next</h2></div>{upcoming.length ? upcoming.slice(0,4).map(event=><div className="cal-upcoming-item" key={event.id}><button className="cal-upcoming-date" aria-label={`Find ${examMap.get(event.examId)!.name} ${event.title} on calendar`} onClick={()=>jump(event.date)}><b>{dateLabel(event.date,{day:"numeric"})}</b><span>{dateLabel(event.date,{month:"short"})}</span></button><EventCard compact event={event} exam={examMap.get(event.examId)!} today={today}/></div>) : <p className="cal-small">No upcoming verified dates match this shortlist and filter.</p>}</section>
        </div>
        <section className="cal-awaiting" aria-labelledby="calendar-awaiting-title"><div className="cal-section-heading"><span className="cal-eyebrow">NO GUESSWORK</span><h2 id="calendar-awaiting-title">Awaiting verified dates <span className="cal-count-bubble">{awaiting.length}</span></h2><p>These milestones have no verified date in this edition. They won’t appear as guessed dates on your calendar.</p></div>{awaiting.length ? <div className="cal-awaiting-list">{awaiting.map(({exam,milestones})=><details key={exam.id} className={`cal-awaiting-exam cal-color-${exam.color}`}><summary><span className="cal-exam-dot"/><b>{exam.name}</b><span>{milestones.length} milestones</span></summary><div className="cal-awaiting-detail"><div>{milestones.map(milestone=><span className="cal-pending-chip" key={milestone}>{MILESTONE_LABELS[milestone]} · Date not verified</span>)}</div><a className="cal-source" target="_blank" rel="noreferrer" href={exam.officialUrl}>Check official exam portal ↗</a></div></details>)}</div> : <p className="cal-small">{selected.length?"All tracked milestones have a verified calendar date.":"Your selected exams will appear here."}</p>}</section>
        <section className="cal-export-bar"><div><h2>Take your dates with you.</h2><p>Export upcoming dates for your followed exams to Google, Apple or Outlook Calendar.</p><small>Source review: {dateLabel(reviewedOn)}. Schedules can change; confirm with the official notice. Exported files do not update automatically.</small></div><button className="btn btn-pen" disabled={!datedEvents.some(event=>(event.endDate??event.date)>=today)} onClick={exportCalendar}>Export .ics <span aria-hidden="true">↗</span></button></section>
        {exportMessage && <p className="notice" role="status">{exportMessage}</p>}
      </div>
    </div>
    {dayOpen && (
      <div className="cal-modal-backdrop" onClick={()=>setDayOpen(false)}>
        <div className="cal-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-day-title" onClick={(event)=>event.stopPropagation()}>
          <div className="cal-modal-head">
            <div className="cal-section-heading">
              <span className="cal-eyebrow">A CLOSER LOOK</span>
              <h2 id="calendar-day-title">
                {day === today ? "Today" : dateLabel(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                <span className="cal-count-bubble">{dayEvents.length}</span>
              </h2>
            </div>
            <button autoFocus className="cal-modal-close" onClick={()=>setDayOpen(false)} aria-label="Close day details">×</button>
          </div>
          {dayEvents.length ? (
            dayEvents.map((event) => <EventCard event={event} exam={examMap.get(event.examId)!} today={today} key={event.id} />)
          ) : (
            <div className="cal-day-empty">
              <span aria-hidden="true">✧</span>
              <h3>A little breathing room.</h3>
              <p>No verified event for your selected exams on this date.</p>
              <button className="cal-text-button" onClick={()=>{setDayOpen(false);jump(today);}}>Back to today</button>
            </div>
          )}
        </div>
      </div>
    )}
  </div>;
}
