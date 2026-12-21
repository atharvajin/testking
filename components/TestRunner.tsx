"use client";
import QuestionContent from "@/components/QuestionContent";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { xatQuestionAllowed, type XatRules } from "@/lib/exam-profiles";
import { useRouter } from "next/navigation";
import { saveProgress, submitAttempt } from "@/lib/actions";
import { secondsLeft, synchronizedDeadline, validProgress, UUID } from "@/lib/exam";
import { ProgressQueue } from "@/lib/progress";
import RacePace from "@/components/RacePace";
import { formatDuration } from "@/lib/analytics";
import type { AttemptRace } from "@/lib/race";
import type { AnswerRow } from "@/lib/types";
import { commitResponse, draftSelection } from "@/lib/answer-drafts";

type Q = {
  id: string;
  position: number;
  stem: string;
  options: string[];
  topic: string | null;
  difficulty: string;
};

type Section = { id: string; name: string; slug: string; questions: Q[] };

type Props = {
  examRules?: XatRules;
  guest?: boolean;
  attemptId: string;
  testName: string;
  candidate: string;
  sections: Section[];
  initialAnswers: Record<string, number | null>;
  initialMarked: Record<string, boolean>;
  initialVisited: Record<string, boolean>;
  initialTimeMs: Record<string, number>;
  totalDurationMs: number;
  race: AttemptRace | null;
  loadRace?: boolean;
  synchronizeClock?: boolean;
  remainingSeconds: number;
  submitInSeconds: number;
  initialTabSwitches: number;
  lastQuestionId: string | null;
  correctMark: number;
  wrongMark: number;
};

function fmt(total: number) {
  const m = Math.floor(Math.max(0, total) / 60);
  const s = Math.max(0, total) % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const STATUS = {
  answered: "st-a",
  answeredMarked: "st-am",
  marked: "st-m",
  seen: "st-na",
  unseen: "",
  current: "is-cur",
};

export default function TestRunner({
  examRules,
  guest = false,
  attemptId,
  testName,
  candidate,
  sections,
  initialAnswers,
  initialMarked,
  initialVisited,
  initialTimeMs,
  totalDurationMs,
  race,
  loadRace = false,
  synchronizeClock = false,
  remainingSeconds,
  submitInSeconds,
  initialTabSwitches,
  lastQuestionId,
  correctMark,
  wrongMark,
}: Props) {
  const router = useRouter();
  const all = useMemo(() => sections.flatMap((s) => s.questions), [sections]);
  const sectionByQuestion = useMemo(() => new Map(sections.flatMap(section => section.questions.map(question => [question.id,section.slug] as const))), [sections]);
  const sectionStart = useMemo(() => {
    const map = new Map<string, number>();
    let n = 0;
    for (const s of sections) {
      map.set(s.id, n);
      n += s.questions.length;
    }
    return map;
  }, [sections]);

  const tabButtons=useRef(new Map<string,HTMLButtonElement>());
  const [idx, setIdx] = useState(() =>
    Math.max(
      0,
      all.findIndex((q) => q.id === lastQuestionId),
    ),
  );
  const [answers, setAnswers] = useState(initialAnswers);
  const [drafts,setDrafts]=useState<Record<string,number|null>>({});
  const [offline,setOffline]=useState(false);
  const [marked, setMarked] = useState(initialMarked);
  const [visited, setVisited] = useState(initialVisited);
  const [questionTimes, setQuestionTimes] = useState(initialTimeMs);
  const [remaining, setRemaining] = useState(remainingSeconds);
  const [showSubmit, setShowSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [tabs, setTabs] = useState(initialTabSwitches);
  const [saveState, setSaveState] = useState("All answers saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [restoredAttemptId, setRestoredAttemptId] = useState<string|null>(null);
  const [clockReady,setClockReady]=useState(!synchronizeClock);
  const [clockError,setClockError]=useState("");
  const ready=restoredAttemptId===attemptId&&clockReady;
  const [raceData,setRaceData]=useState(race);
  const deadline = useRef(0);
  const manualUnlock = useRef(0);
  const lastSyncedAnswers = useRef({...initialAnswers});
  const questionOpen = useCallback((id: string) => xatQuestionAllowed(examRules, sectionByQuestion.get(id) ?? "", secondsLeft(deadline.current, performance.now())), [examRules,sectionByQuestion]);
  const splitParts = Boolean(examRules?.part1_seconds && examRules?.gk_seconds);
  const gkPhase = splitParts && remaining <= (examRules?.gk_seconds ?? 0);
  useEffect(() => {
    if(!ready || !splitParts)return;
    const allowed = (id: string) => xatQuestionAllowed(examRules,sectionByQuestion.get(id) ?? "",remaining);
    if(!allowed(all[idx]?.id ?? ""))setIdx(Math.max(0,all.findIndex(question=>allowed(question.id))));
    setDrafts(previous=>Object.fromEntries(Object.entries(previous).filter(([id])=>allowed(id))));
  }, [ready,splitParts,gkPhase,idx,all,examRules,sectionByQuestion]);
  const lastAutoSubmit = useRef(-Infinity);
  useEffect(()=>{
    if(!synchronizeClock)return;
    setClockReady(false);
    let active=true,syncing=false;
    const sync=async()=>{
      if(syncing||submitted.current)return;
      syncing=true;const sent=performance.now();
      try{
        const response=await fetch(`/api/attempts/${attemptId}/clock`,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});
        const {clock}=response.ok?await response.json():{clock:null};
        if(!active)return;
        if(!clock)throw new Error("Reconnect to synchronize the exam clock.");
        deadline.current=synchronizedDeadline(clock.serverNow,clock.deadlineAt,sent,performance.now());
        setRemaining(secondsLeft(deadline.current,performance.now()));setClockReady(true);setClockError("");
      }catch{if(active)setClockError("Could not synchronize the exam clock. Reconnect; retrying automatically.");}
      finally{syncing=false;}
    };
    void sync();const timer=setInterval(()=>void sync(),30000);
    window.addEventListener("online",sync);
    return()=>{active=false;clearInterval(timer);window.removeEventListener("online",sync);};
  },[attemptId,synchronizeClock]);
  useEffect(()=>{
    if(!loadRace)return;
    const controller=new AbortController();
    void fetch(`/api/attempts/${attemptId}/race`,{cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])})
      .then(async response=>{if(!response.ok)return;const body=await response.json();if(!controller.signal.aborted)setRaceData(body.race??null);}).catch(()=>{});
    return()=>controller.abort();
  },[attemptId,loadRace]);
  const storageKey = `testking:progress:v1:${attemptId}`;
  const restoredBackup = useRef<string|null>(null);
  const queue = useRef<ProgressQueue | null>(null);
  if (!queue.current) {
    queue.current = new ProgressQueue(
      async (progress) => {
        // Persist the retry identity before the request can reach the server.
        storeDraft();
        const result = await saveProgress(
          attemptId,
          progress.rows,
          progress.tabs,
          progress.lastQuestionId,
          progress.batchId,
        );
        if (!result.ok)
          throw new Error(result.error || "Could not save your answers.");
        const ignored = new Set(result.ignored_question_ids ?? []);
        for(const row of progress.rows)if(!ignored.has(row.question_id))lastSyncedAnswers.current[row.question_id]=row.selected_index;
        if(ignored.size){
          const restore = (previous: Record<string,number|null>) => ({...previous,...Object.fromEntries([...ignored].map(id=>[id,lastSyncedAnswers.current[id]??null]))});
          stateRef.current.answers=restore(stateRef.current.answers);setAnswers(restore);
          setWarning("Some changes arrived after that XAT part closed. Only responses saved during its time window count.");
        }
      },
      initialTabSwitches,
      lastQuestionId,
    );
  }
  const [warning, setWarning] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [gotoValue, setGotoValue] = useState("");
  const submitted = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const busySaving = useRef(false);
  const stateRef = useRef({ answers, marked, visited, drafts });
  stateRef.current = { answers, marked, visited, drafts };
  const timeRef = useRef<{ id: string | null; at: number }>({ id: null, at: 0 });

  const storeDraft = useCallback(() => {
    try {
      if (queue.current!.dirty || Object.keys(stateRef.current.drafts).length)
        localStorage.setItem(
          storageKey,
          JSON.stringify({ ...queue.current!.backup(), drafts:stateRef.current.drafts, deadlineAt:Date.now()+Math.max(0,deadline.current-performance.now()) }),
        );
      else localStorage.removeItem(storageKey);
    } catch {
      /* Local backup is optional; server saves still work. */
    }
  }, [storageKey]);

  const flush = useCallback(async () => {
    if (submitted.current || busySaving.current || !queue.current!.dirty)
      return;
    busySaving.current = true;
    setSaveState("Syncing saved responses…");
    try {
      await queue.current!.flush();
      setSaveState("Saved responses synchronized");
      setSaveError(null);
    } catch (e) {
      setSaveState("Saved on this device. Server sync needs retrying.");
      setSaveError(
        e instanceof Error
          ? e.message
          : "Saving failed. Reconnect and retry before time runs out.",
      );
    } finally {
      busySaving.current = false;
      storeDraft();
    }
  }, [storeDraft]);

  const creditTime = useCallback(() => {
    const active = timeRef.current;
    if (!active.id || submitted.current || !questionOpen(active.id)) return;
    const now = performance.now();
    const ms = Math.round(Math.min(Math.max(now - active.at, 0), 600000));
    if (ms < 500) return;
    active.at = now;
    const activeId = active.id;
    setQuestionTimes(times => ({ ...times, [activeId]: (times[activeId] ?? 0) + ms }));
    const st = stateRef.current;
    queue.current!.put({
      question_id: active.id,
      selected_index: st.answers[active.id] ?? null,
      marked: !!st.marked[active.id],
      visited: true,
      time_ms: ms,
    });
    setSaveState("Unsaved changes");
    storeDraft();
    void flush();
  }, [flush, storeDraft, questionOpen]);

  const question = all[idx];
  const currentSection = useMemo(
    () => sections.find((s) => s.questions.some((q) => q.id === question?.id)),
    [sections, question?.id],
  );

  useEffect(()=>{if(ready)tabButtons.current.get(currentSection?.id??"")?.scrollIntoView?.({block:"nearest",inline:"nearest"});},[ready,currentSection?.id]);

  const stats = useMemo(() => {
    let answered = 0;
    let markedOnly = 0;
    let answeredMarked = 0;
    let seen = 0;
    let unseen = 0;
    for (const q of all) {
      const isAnswered = answers[q.id] !== null && answers[q.id] !== undefined;
      const isMarked = !!marked[q.id];
      if (isAnswered) {
        answered++;
        if (isMarked) answeredMarked++;
      } else if (isMarked) markedOnly++;
      else if (visited[q.id]) seen++;
      else unseen++;
    }
    return {
      answered,
      markedOnly,
      answeredMarked,
      seen,
      unseen,
      total: all.length,
    };
  }, [all, answers, marked, visited]);

  const persist = useCallback(
    (qid: string, sel: number | null, mk: boolean) => {
      if (submitted.current || performance.now() >= deadline.current || !questionOpen(qid)) return;
      queue.current!.put({
        question_id: qid,
        selected_index: sel,
        marked: mk,
        visited: true,
      });
      setVisited((v) => ({ ...v, [qid]: true }));
      setSaveState("Unsaved changes");
      storeDraft();
      void flush();
    },
    [flush, storeDraft, questionOpen],
  );

  const visit = useCallback(
    (i: number) => {
      if (submitted.current) return;
      const q = all[i];
      if (!q || !questionOpen(q.id)) return;
      creditTime();
      setIdx(i);
      queue.current!.metadata(queue.current!.tabs, q.id);
      storeDraft();
      setPaletteOpen(false);
    },
    [all, creditTime, storeDraft, questionOpen],
  );

  const submit = useCallback(async () => {
    if (submitted.current) return;
    creditTime();
    submitted.current = true;
    setSubmitting(true);
    try {
      // Flush committed responses first; drafts are never silently submitted.
      let saved=true;
      try {
        await queue.current!.flush();
      } catch {
        if (performance.now()<deadline.current) throw new Error("Reconnect to synchronize saved responses before submitting.");
        saved=false;
      }
      const progress = queue.current!.snapshot();
      const result = await submitAttempt(
        attemptId,
        [],
        progress.tabs,
        progress.lastQuestionId,
      );
      if (!result.ok)
        throw new Error(result.error || "Submission failed. Please retry.");
      try {
        localStorage.removeItem(storageKey);
      } catch {
        /* Optional local backup. */
      }
      router.replace(
        `/results/${attemptId}${result.unsavedExpired || !saved ? "?unsaved=1" : ""}`,
      );
      router.refresh();
    } catch (e) {
      submitted.current = false;
      setSubmitting(false);
      setSaveError(
        e instanceof Error ? e.message : "Submission failed. Please retry.",
      );
      storeDraft();
    }
  }, [attemptId, router, storageKey, storeDraft, creditTime]);

  useEffect(() => {
    if (!ready) return;
    timeRef.current = { id: question?.id ?? null, at: performance.now() };
  }, [ready, question?.id]);

  useEffect(() => {
    if (!ready) return;
    const timer = setInterval(() => creditTime(), 20000);
    return () => clearInterval(timer);
  }, [ready, creditTime]);

  useEffect(() => {
    // Clock actions can refresh the server props. Resume this attempt once;
    // replaying its backup would move the student back into an expired part.
    if(restoredBackup.current===storageKey){setRestoredAttemptId(attemptId);return;}
    restoredBackup.current=storageKey;
    if(!synchronizeClock)deadline.current = performance.now() + remainingSeconds * 1000;
    manualUnlock.current = performance.now() + submitInSeconds * 1000;
    try {
      const draft = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (draft && validProgress(draft.rows) && remainingSeconds > 0) {
        const known = new Set(all.map((q) => q.id));
        const restoredAnswers: Record<string, number | null> = {};
        const restoredMarked: Record<string, boolean> = {};
        const restoredVisited: Record<string, boolean> = {};
        const restoredTimes: Record<string, number> = {};
        for (const row of draft.rows) {
          if (!known.has(row.question_id)) continue;
          queue.current!.put(row);
          restoredAnswers[row.question_id] = row.selected_index;
          restoredMarked[row.question_id] = row.marked;
          restoredVisited[row.question_id] = row.visited;
          restoredTimes[row.question_id] = (initialTimeMs[row.question_id] ?? 0) + (row.time_ms ?? 0);
        }
        setAnswers((a) => ({ ...a, ...restoredAnswers }));
        setMarked((m) => ({ ...m, ...restoredMarked }));
        setVisited((v) => ({ ...v, ...restoredVisited }));
        setQuestionTimes(times => ({ ...times, ...restoredTimes }));
        const recoveredDrafts:Record<string,number|null>={};
        for(const [id,value] of Object.entries(draft.drafts??{}))if(known.has(id)&&(value===null||(Number.isInteger(value)&&Number(value)>=0&&Number(value)<(all.find(question=>question.id===id)?.options.length??0))))recoveredDrafts[id]=value as number|null;
        setDrafts(recoveredDrafts);stateRef.current.drafts=recoveredDrafts;
        if(draft.pending?.batchId && UUID.test(draft.pending.batchId) && validProgress(draft.pending.rows) && draft.pending.rows.every((row:AnswerRow)=>known.has(row.question_id)) && Number.isSafeInteger(draft.pending.tabs) && draft.pending.tabs>=0 && (draft.pending.lastQuestionId===null || known.has(draft.pending.lastQuestionId)))queue.current!.restorePending(draft.pending);
        const restoredTabs =
          Number.isSafeInteger(draft.tabs) && draft.tabs >= 0
            ? Math.max(initialTabSwitches, draft.tabs)
            : initialTabSwitches;
        const restoredId = known.has(draft.lastQuestionId)
          ? draft.lastQuestionId
          : lastQuestionId;
        queue.current!.metadata(restoredTabs, restoredId);
        setTabs(restoredTabs);
        setIdx(
          Math.max(
            0,
            all.findIndex((q) => q.id === restoredId),
          ),
        );
      }
    } catch {
      /* Invalid backups do not prevent loading server progress. */
    }
    // Keep the completion marker and readiness in the same React state update.
    // The backup guard must also mark readiness when React replays this effect.
    setRestoredAttemptId(attemptId);
  }, [
    attemptId,
    restoredAttemptId,
    remainingSeconds,
    submitInSeconds,
    storageKey,
    all,
    initialTabSwitches,
    lastQuestionId,
    initialTimeMs,
    synchronizeClock,
  ]);

  useEffect(() => {
    if (!ready) return;
    const tick = () => {
      const left = secondsLeft(deadline.current, performance.now());
      setRemaining(left);
      if (!left && performance.now() - lastAutoSubmit.current > 5000) {
        lastAutoSubmit.current = performance.now();
        void submit();
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ready, submit]);

  useEffect(() => {
    if (!ready || !question || remaining <= 0 || submitting) return;
    queue.current!.metadata(queue.current!.tabs, question.id);
    if (!visited[question.id]) {
      setVisited((v) => ({ ...v, [question.id]: true }));
      queue.current!.put({
        question_id: question.id,
        selected_index: answers[question.id] ?? null,
        marked: !!marked[question.id],
        visited: true,
      });
    }
    storeDraft();
    void flush();
  }, [
    ready,
    question,
    answers,
    marked,
    visited,
    remaining,
    submitting,
    flush,
    storeDraft,
  ]);

  useEffect(() => {
    if (!ready) return;
    const disconnected=()=>setOffline(true);
    const retry = () => {
      setOffline(!navigator.onLine);
      if (performance.now() < deadline.current) void flush();
    };
    const timer = setInterval(retry, 3000);
    const beforeUnload = (event: BeforeUnloadEvent) => {
      creditTime();
      storeDraft();
      if (queue.current!.dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("online", retry);
    window.addEventListener("offline",disconnected);
    setOffline(!navigator.onLine);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", retry);
      window.removeEventListener("offline",disconnected);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [ready, flush, storeDraft, creditTime]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (submitted.current || performance.now() >= deadline.current) return;
        creditTime();
        const next = queue.current!.tabs + 1;
        queue.current!.metadata(next, queue.current!.lastQuestionId);
        setTabs(next);
        storeDraft();
        void flush();
        setWarning("Leaving the test window is logged. Return to the test.");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [flush, storeDraft, creditTime]);

  // Lock the page behind the runner: only inner panes scroll.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.classList.add("exam-mode");
    document.body.classList.add("exam-mode");
    return () => {
      document.body.style.overflow = prev;
      document.documentElement.classList.remove("exam-mode");
      document.body.classList.remove("exam-mode");
    };
  }, []);

  useEffect(() => {
    if (!warning) return;
    const t = setTimeout(() => setWarning(null), 4000);
    return () => clearTimeout(t);
  }, [warning]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (showSubmit && dialog && !dialog.open) dialog.showModal();
    if (!showSubmit && dialog?.open) dialog.close();
  }, [showSubmit]);
  useEffect(() => {
    if (!paletteOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPaletteOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [paletteOpen]);

  if (!question)
    return (
      <div className="wrap page">
        <p className="notice">No questions found for this test.</p>
      </div>
    );

  const {pending:hasDraft,value:selected}=draftSelection(answers,drafts,question.id);

  const select = (optionIndex: number) => {
    if (submitted.current || performance.now() >= deadline.current || !questionOpen(question.id)) return;
    const next={...stateRef.current.drafts,[question.id]:optionIndex};stateRef.current.drafts=next;setDrafts(next);storeDraft();
  };

  const commitCurrent = (action: "save" | "review" | "clear", advance: boolean) => {
    if(submitted.current || performance.now()>=deadline.current || !questionOpen(question.id))return;
    const st = stateRef.current;
    const confirmed=commitResponse(st.answers,st.drafts,st.marked,question.id,action);
    stateRef.current.answers=confirmed.saved;setAnswers(confirmed.saved);
    stateRef.current.drafts=confirmed.drafts;setDrafts(confirmed.drafts);
    stateRef.current.marked=confirmed.marked;setMarked(confirmed.marked);
    persist(question.id, confirmed.saved[question.id], confirmed.marked[question.id]);
    if (advance) visit(Math.min(all.length - 1, idx + 1));
  };

  const goTo = (n: number) => {
    if (Number.isNaN(n)) return;
    visit(Math.min(Math.max(n, 1), all.length) - 1);
    setGotoValue("");
  };

  const canEnd = ready && performance.now() >= manualUnlock.current && (!splitParts || gkPhase);

  const paletteButton = (q: Q, i: number) => {
    const answered = answers[q.id] !== null && answers[q.id] !== undefined;
    const mk = !!marked[q.id];
    const unsaved=Object.prototype.hasOwnProperty.call(drafts,q.id);
    const cls = unsaved ? STATUS.seen : answered
      ? mk
        ? STATUS.answeredMarked
        : STATUS.answered
      : mk
        ? STATUS.marked
        : visited[q.id]
          ? STATUS.seen
          : STATUS.unseen;
    return (
      <button
        key={q.id}
        disabled={!xatQuestionAllowed(examRules,sectionByQuestion.get(q.id)??"",remaining)}
        onClick={() => visit(i)}
        className={"pq " + cls + (i === idx ? " is-cur" : "")}
        aria-label={
          "Question " +
          (i + 1) +
          (unsaved ? ", not saved" : answered
            ? ", answered"
            : visited[q.id]
              ? ", not answered"
              : ", not visited") +
          (mk ? ", marked for review" : "")
        }
        aria-current={i === idx ? "step" : undefined}
      >
        {i + 1}
      </button>
    );
  };
  return (
    <div className="exam ex-shell">
      <h1 className="sr-only">{testName}</h1>
      <header className="ex-bar">
        <div style={{ minWidth: 0 }}>
          <div className="ex-brand">ILoveMocks</div>
          <div className="ex-title">{testName}</div>
        </div>
        <div className="ex-header-actions">
          <button className="btn btn-quiet ex-pal-btn" aria-label="Open question palette" title="Question palette" onClick={() => setPaletteOpen(true)}>{idx + 1} / {all.length}</button>
          <div className="ex-time" role="timer" aria-label="Time left">
            <small>Time left</small>
            <span className={"ex-clock" + (remaining <= 300 ? " is-low" : "")}>
              {fmt(splitParts && !gkPhase ? Math.max(0,remaining-(examRules?.gk_seconds??0)) : remaining)}
            </span>
          </div>
          <div className="ex-cand">
            <span className="avatar" aria-hidden="true">
              {candidate.slice(0, 1).toUpperCase()}
            </span>
            <span className="who-name">{candidate.split(" ")[0]}</span>
          </div>
          <button
            className="btn btn-sm ex-end"
            onClick={() => setShowSubmit(true)}
            disabled={!canEnd || submitting}
            title={
              canEnd
                ? "Submit the test"
                : "Submission unlocks when the GK part begins"
            }
          >
            End test
          </button>
        </div>
      </header>

      <nav className="ex-tabs" role="tablist" aria-label="Exam sections">
        {sections.map((s) => (
          <button
            key={s.id}
            className="ex-tab"
            ref={node=>{if(node)tabButtons.current.set(s.id,node);else tabButtons.current.delete(s.id);}}
            disabled={!xatQuestionAllowed(examRules,s.slug,remaining)}
            onClick={() => visit(sectionStart.get(s.id) ?? 0)}
            aria-selected={currentSection?.id === s.id}
            role="tab"
            aria-controls="exam-question"
          >
            {s.name}
            <span className="cnt">{s.questions.length}</span>
          </button>
        ))}
      </nav>
      <div className="ex-body">
        <section
          className="ex-main"
          id="exam-question"
          aria-label="Current question"
        >
          {examRules && <p className="notice xat-part-note" role="status">{splitParts ? gkPhase ? "Part 2 · General Knowledge. Part 1 is closed." : "Part 1 · GK opens when this part ends. You cannot return to Part 1." : "XAT sectional practice"} {examRules.year} pattern.</p>}
          <div className="ex-qhead">
            <h2>
              Question {idx + 1} <span className="muted">of {all.length}</span>
            </h2>
            <RacePace key={raceData?"loaded":"waiting"} race={raceData} elapsedMs={Math.max(0,totalDurationMs - remaining * 1000)} answered={stats.answered} />
            <span className="ex-marks">
              Correct <b>+{correctMark}</b> · Wrong <i>{examRules && currentSection?.slug === "general-knowledge" ? 0 : wrongMark}</i>
            </span>
          </div>
          <div className="question-timing" aria-label="Question timing comparison">
            <span>Your time: <b>{formatDuration(((questionTimes[question.id] ?? 0) + (ready && timeRef.current.id === question.id && !submitting ? Math.max(0,performance.now() - timeRef.current.at) : 0)) / 1000)}</b></span>
            {(() => { const timing = raceData?.questionTimes.find(t => t.questionId === question.id); return timing?.averageMs != null
              ? <span title="Other students’ latest correct attempts with recorded time">Average correct solve: <b>{formatDuration(timing.averageMs / 1000)}</b> ({timing.samples} {timing.samples === 1 ? "student" : "students"})</span>
              : <span className="muted">Average correct solve: no recorded data yet</span>; })()}
          </div>
          <div className="rev-meta">
            {question.topic && <span className="chip">{question.topic}</span>}
          </div>
          <p
            className="ex-stem"
            onCopy={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <QuestionContent text={question.stem}/>
          </p>
          <div className="ex-opts" aria-label="Answer options">
            {question.options.map((opt, i) => (
              <button
                key={i}
                className={"opt" + (selected === i ? ` is-on${hasDraft?" is-draft":""}` : "")}
                aria-pressed={selected === i}
                onClick={() => select(i)}
                disabled={!ready || submitting || remaining <= 0}
              >
                <span className="key">{String.fromCharCode(65 + i)}</span>
                <span>{opt}</span>
              </button>
            ))}
          </div>
          <div className="ex-save">
            <span role="status" aria-live="polite">
              {Object.keys(drafts).length ? "Selection not saved. Use Save & next to confirm." : saveState}
            </span>
            {tabs > 0 && <span> · {tabs} tab switches logged</span>}
            {offline && <p className="notice">You’re offline. Responses and selections are backed up on this device. The exam clock keeps running; saved responses synchronize when you reconnect.</p>}
            {!clockReady&&<p role="status">Synchronizing the exam clock…</p>}
            {clockError&&<p role="alert">{clockError}</p>}
            {saveError && (
              <div className="notice error" role="alert">
                {saveError}{" "}
                <button
                  className="inline-link"
                  onClick={() => (remaining > 0 ? void flush() : void submit())}
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        </section>
        <aside
          className={"ex-side" + (paletteOpen ? " open" : "")}
          aria-label="Question palette"
        >
          <div className="palette-heading">
            <h3>Question palette</h3>
            <button
              className="btn btn-quiet btn-sm ex-mobile-close"
              onClick={() => setPaletteOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="legend-grid">
            {[
              [
                STATUS.answered,
                "Answered",
                stats.answered - stats.answeredMarked,
              ],
              [STATUS.seen, "Not answered", stats.seen],
              [STATUS.unseen, "Not visited", stats.unseen],
              [STATUS.marked, "Marked", stats.markedOnly],
              [
                STATUS.answeredMarked,
                "Answered & marked",
                stats.answeredMarked,
              ],
            ].map(([cls, label, count]) => (
              <span key={String(label)}>
                <span className={"pq sm " + cls} aria-hidden="true">
                  {count}
                </span>
                {label}
              </span>
            ))}
          </div>
          <div>
            {sections.map((s) => (
              <div className="pal-section" key={s.id}>
                <h3>{s.name}</h3>
                <div className="pal">
                  {s.questions.map((q, i) =>
                    paletteButton(q, (sectionStart.get(s.id) ?? 0) + i),
                  )}
                </div>
              </div>
            ))}
          </div>
          <form
            className="ex-goto"
            onSubmit={(e) => {
              e.preventDefault();
              if (gotoValue) goTo(Number(gotoValue));
            }}
          >
            <div className="field">
              <label htmlFor="question-number">Go to question</label>
              <input
                id="question-number"
                value={gotoValue}
                onChange={(e) =>
                  setGotoValue(e.target.value.replace(/\D/g, ""))
                }
                inputMode="numeric"
                placeholder="Question no."
              />
            </div>
            <button className="btn btn-ghost btn-sm">Go</button>
          </form>
          <div className="ex-submit">
            <button
              className="btn btn-pen"
              onClick={() => setShowSubmit(true)}
              disabled={!canEnd || submitting}
            >
              Submit test
            </button>
            {!canEnd && <small>Submission opens when the GK part begins.</small>}
            <small>Answered questions marked for review still count.</small>
          </div>
        </aside>
      </div>
      <div
        className={"ex-scrim" + (paletteOpen ? " open" : "")}
        onClick={() => setPaletteOpen(false)}
        aria-hidden="true"
      />
      <footer className="ex-actions">
        <button
          className="btn btn-ghost"
          onClick={() => commitCurrent("review", true)}
          disabled={!ready || submitting || remaining <= 0}
        >
          Mark for review & next
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => commitCurrent("clear", false)}
          disabled={
            selected === null ||
            selected === undefined ||
            submitting ||
            remaining <= 0
          }
        >
          Clear response
        </button>
        <span className="spacer" />
        <button
          className="btn btn-quiet"
          onClick={() => visit(Math.max(0, idx - 1))}
          disabled={idx === 0 || submitting}
        >
          Previous
        </button>
        <button
          className="btn btn-pen primary-next"
          onClick={() => commitCurrent("save", true)}
          disabled={!ready || submitting || remaining <= 0}
        >
          {idx === all.length - 1 ? "Save response" : "Save & next"}
        </button>
      </footer>
      {warning && (
        <div className="toasts" role="status">
          <p className="toast">{warning}</p>
        </div>
      )}
      <dialog
        ref={dialogRef}
        className="modal"
        aria-labelledby="submit-title"
        onCancel={(e) => {
          if (submitting) e.preventDefault();
          else setShowSubmit(false);
        }}
        onClose={() => setShowSubmit(false)}
      >
        <h2 id="submit-title">Submit your test?</h2>
        {Object.keys(drafts).length>0 && <p className="notice error">{Object.keys(drafts).length} question(s) have unsaved changes. These changes will not be applied; only your last saved responses will be scored.</p>}
        {guest && <p className="notice">Your answers will be saved. Create a free account or sign in next to view your result.</p>}
        <p className="muted">
          You have {fmt(splitParts && !gkPhase ? Math.max(0,remaining-(examRules?.gk_seconds??0)) : remaining)} left. Once you submit, your answers can’t be
          changed.
        </p>
        <div className="stats">
          {[
            [stats.answered, "Answered"],
            [stats.total - stats.answered, "Unattempted"],
            [stats.markedOnly + stats.answeredMarked, "Marked"],
          ].map(([value, label]) => (
            <div key={label}>
              <b>{value}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
        {saveError && (
          <p className="notice error space-top" role="alert">
            {saveError}
          </p>
        )}
        <div className="row">
          <button
            className="btn btn-ghost"
            disabled={submitting}
            onClick={() => setShowSubmit(false)}
          >
            Back to test
          </button>
          <button
            className="btn btn-pen"
            disabled={submitting}
            onClick={submit}
          >
            {submitting ? "Submitting…" : "Submit test"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
