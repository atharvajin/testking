"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { saveAnswer, submitAttempt } from "@/lib/actions";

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
  attemptId: string;
  testName: string;
  candidate: string;
  sections: Section[];
  initialAnswers: Record<string, number | null>;
  initialMarked: Record<string, boolean>;
  initialVisited: Record<string, boolean>;
  remainingSeconds: number;
};

function fmt(total: number) {
  const m = Math.floor(Math.max(0, total) / 60);
  const s = Math.max(0, total) % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const STATUS = {
  answered: "border-ok/60 bg-ok text-[#04120b]",
  answeredMarked: "border-gold bg-ok/80 text-[#04120b]",
  marked: "border-gold/70 bg-gold/20 text-goldsoft",
  seen: "border-bad/50 bg-bad/20 text-bad",
  unseen: "border-line bg-panel2 text-mist",
  current: "ring-2 ring-white ring-offset-2 ring-offset-panel",
};

export default function TestRunner({
  attemptId,
  testName,
  candidate,
  sections,
  initialAnswers,
  initialMarked,
  initialVisited,
  remainingSeconds,
}: Props) {
  const all = useMemo(() => sections.flatMap((s) => s.questions), [sections]);
  const sectionStart = useMemo(() => {
    const map = new Map<string, number>();
    let n = 0;
    for (const s of sections) {
      map.set(s.id, n);
      n += s.questions.length;
    }
    return map;
  }, [sections]);

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState(initialAnswers);
  const [marked, setMarked] = useState(initialMarked);
  const [visited, setVisited] = useState(initialVisited);
  const [remaining, setRemaining] = useState(remainingSeconds);
  const [showSubmit, setShowSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [tabs, setTabs] = useState(0);
  const [warning, setWarning] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [gotoValue, setGotoValue] = useState("");
  const submitted = useRef(false);

  const question = all[idx];
  const currentSection = useMemo(
    () => sections.find((s) => s.questions.some((q) => q.id === question?.id)),
    [sections, question?.id]
  );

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
    return { answered, markedOnly, answeredMarked, seen, unseen, total: all.length };
  }, [all, answers, marked, visited]);

  const persist = useCallback(
    (qid: string, sel: number | null, mk: boolean) => {
      void saveAnswer(attemptId, qid, sel, mk);
    },
    [attemptId]
  );

  const visit = useCallback(
    (i: number) => {
      const q = all[i];
      if (!q) return;
      setIdx(i);
      setVisited((v) => (v[q.id] ? v : { ...v, [q.id]: true }));
      setPaletteOpen(false);
    },
    [all]
  );

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    try {
      await submitAttempt(attemptId, tabs);
    } catch {
      submitted.current = false;
      setSubmitting(false);
    }
  }, [attemptId, tabs]);

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(timer);
          void submit();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [submit]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        setTabs((t) => t + 1);
        setWarning("Leaving the test window is logged. Return to the test.");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Lock the page behind the runner: only inner panes scroll.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (!warning) return;
    const t = setTimeout(() => setWarning(null), 4000);
    return () => clearTimeout(t);
  }, [warning]);

  if (!question) return <p className="p-10 text-mist">No questions found for this test.</p>;

  const selected = answers[question.id];
  const isMarked = !!marked[question.id];

  const select = (optionIndex: number) => {
    setAnswers((a) => ({ ...a, [question.id]: optionIndex }));
    persist(question.id, optionIndex, isMarked);
  };

  const clear = () => {
    setAnswers((a) => ({ ...a, [question.id]: null }));
    persist(question.id, null, isMarked);
  };

  const toggleMark = (advance = false) => {
    const next = !isMarked;
    setMarked((m) => ({ ...m, [question.id]: next }));
    persist(question.id, selected ?? null, next);
    if (advance) visit(Math.min(all.length - 1, idx + 1));
  };

  const saveAndNext = () => {
    persist(question.id, selected ?? null, isMarked);
    visit(Math.min(all.length - 1, idx + 1));
  };

  const goTo = (n: number) => {
    if (Number.isNaN(n)) return;
    visit(Math.min(Math.max(n, 1), all.length) - 1);
    setGotoValue("");
  };

  const canEnd = remaining <= 20 * 60;

  const paletteButton = (q: Q, i: number) => {
    const isAnswered = answers[q.id] !== null && answers[q.id] !== undefined;
    const isMarkedQ = !!marked[q.id];
    const base = isAnswered
      ? isMarkedQ
        ? STATUS.answeredMarked
        : STATUS.answered
      : isMarkedQ
        ? STATUS.marked
        : visited[q.id]
          ? STATUS.seen
          : STATUS.unseen;
    return (
      <button
        key={q.id}
        onClick={() => visit(i)}
        title={`Question ${i + 1}${isAnswered ? " · answered" : ""}${isMarkedQ ? " · marked" : ""}`}
        className={`h-8 rounded-md border text-xs font-semibold tabular-nums transition hover:brightness-125 ${base} ${
          i === idx ? STATUS.current : ""
        }`}
      >
        {i + 1}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-ink text-[#e7ebf3]">
      {/* top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-panel px-3 sm:px-5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">
            <span className="text-gold">TestKing</span> · {testName}
          </p>
          <p className="truncate text-[11px] text-mist">{candidate}</p>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => setPaletteOpen(true)}
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium lg:hidden"
          >
            Palette
          </button>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wide text-mist">Time left</p>
            <p
              className={`font-mono text-lg font-semibold leading-none tabular-nums ${
                remaining <= 300 ? "text-bad" : "text-gold"
              }`}
            >
              {fmt(remaining)}
            </p>
          </div>
          <button
            onClick={() => setShowSubmit(true)}
            disabled={!canEnd}
            title={canEnd ? "Submit the test" : "End Test unlocks in the last 20 minutes"}
            className="rounded-lg bg-bad/90 px-3 py-2 text-xs font-semibold text-white transition hover:bg-bad disabled:cursor-not-allowed disabled:bg-panel2 disabled:text-mist sm:px-4 sm:text-sm"
          >
            End Test
          </button>
        </div>
      </header>

      {/* section tabs */}
      <nav className="flex shrink-0 items-stretch overflow-x-auto border-b border-line bg-panel/60">
        {sections.map((s) => {
          const active = currentSection?.id === s.id;
          return (
            <button
              key={s.id}
              onClick={() => visit(sectionStart.get(s.id) ?? 0)}
              className={`shrink-0 border-b-2 px-3 py-2.5 text-xs font-medium transition sm:px-5 sm:text-sm ${
                active
                  ? "border-gold bg-gold/10 text-goldsoft"
                  : "border-transparent text-mist hover:text-white"
              }`}
            >
              {s.name}
              <span className="ml-2 text-[11px] text-mist">{s.questions.length}</span>
            </button>
          );
        })}
        <div className="ml-auto hidden shrink-0 items-center gap-4 px-5 text-[11px] text-mist sm:flex">
          <span className="rounded-full bg-panel2 px-2 py-0.5">Type: MCQ</span>
          <span>Marks: +1.00</span>
          <span className="text-bad">−0.25</span>
        </div>
      </nav>

      {/* body */}
      <div className="flex min-h-0 flex-1">
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-4 py-5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">Question No. {idx + 1}</span>
              <span className="rounded-full bg-panel2 px-2 py-0.5 text-[10px] uppercase tracking-wide text-mist">
                {currentSection?.name}
              </span>
              <span className="rounded-full bg-panel2 px-2 py-0.5 text-[10px] capitalize text-mist">
                {question.difficulty}
              </span>
              {question.topic && (
                <span className="rounded-full bg-panel2 px-2 py-0.5 text-[10px] text-mist">
                  {question.topic}
                </span>
              )}
            </div>

            <div
              className="mt-4 select-none whitespace-pre-line text-[16px] leading-relaxed sm:text-[17px]"
              onCopy={(e) => e.preventDefault()}
              onCut={(e) => e.preventDefault()}
              onContextMenu={(e) => e.preventDefault()}
            >
              {question.stem}
            </div>

            <div className="mt-5 space-y-2.5">
              {question.options.map((opt, i) => {
                const active = selected === i;
                return (
                  <button
                    key={i}
                    onClick={() => select(i)}
                    className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition sm:px-4 sm:py-3 ${
                      active
                        ? "border-gold bg-gold/10"
                        : "border-line bg-panel2/50 hover:border-line hover:bg-panel2"
                    }`}
                  >
                    <span
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] font-bold ${
                        active ? "border-gold bg-gold text-ink" : "border-line text-mist"
                      }`}
                    >
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="text-sm leading-relaxed">{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="pb-6 pt-6 text-[11px] text-mist">
              Answers save automatically. Copying question text is disabled during the test.
            </div>
          </div>
        </main>

        {/* palette */}
        <aside
          className={`${
            paletteOpen ? "fixed inset-0 z-50 flex flex-col bg-ink/95 lg:static" : "hidden"
          } w-full shrink-0 border-l border-line bg-panel lg:flex lg:w-[300px] lg:flex-col`}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">Question palette</h2>
            <button
              onClick={() => setPaletteOpen(false)}
              className="rounded border border-line px-2 py-0.5 text-xs text-mist lg:hidden"
            >
              Close
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
              {[
                [STATUS.answered, "Answered", stats.answered],
                [STATUS.seen, "Not answered", stats.seen],
                [STATUS.unseen, "Not visited", stats.unseen],
                [STATUS.marked, "Marked", stats.markedOnly],
                [STATUS.answeredMarked, "Ans & marked", stats.answeredMarked],
              ].map(([cls, label, count]) => (
                <div key={label as string} className="flex items-center gap-1.5 text-mist">
                  <span className={`grid h-5 w-5 place-items-center rounded border text-[10px] font-bold ${cls}`}>
                    {count as number}
                  </span>
                  <span>{label as string}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-4">
              {sections.map((s) => {
                const start = sectionStart.get(s.id) ?? 0;
                return (
                  <div key={s.id}>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-mist">
                      {s.name}
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {s.questions.map((q, i) => paletteButton(q, start + i))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              goTo(Number(gotoValue));
            }}
            className="flex shrink-0 items-center gap-2 border-t border-line px-4 py-3"
          >
            <input
              value={gotoValue}
              onChange={(e) => setGotoValue(e.target.value.replace(/\D/g, ""))}
              placeholder="Question no."
              inputMode="numeric"
              className="min-w-0 flex-1 rounded-lg border border-line bg-panel2 px-2.5 py-1.5 text-xs outline-none focus:border-gold/60"
            />
            <button className="rounded-lg bg-panel2 px-3 py-1.5 text-xs font-medium transition hover:bg-line">
              GO
            </button>
          </form>
        </aside>
      </div>

      {/* action bar */}
      <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-panel px-3 py-2.5 sm:px-5">
        <button
          onClick={() => toggleMark(true)}
          className={`rounded-lg border px-3 py-2 text-xs font-medium transition sm:text-sm ${
            isMarked
              ? "border-gold bg-gold/15 text-goldsoft"
              : "border-line text-[#dfe5f0] hover:border-gold/60"
          }`}
        >
          {isMarked ? "Unmark & Next" : "Mark for review & next"}
        </button>
        <button
          onClick={clear}
          disabled={selected === null || selected === undefined}
          className="rounded-lg border border-line px-3 py-2 text-xs font-medium transition hover:border-bad/60 disabled:opacity-40 sm:text-sm"
        >
          Clear response
        </button>
        <button
          onClick={() => visit(Math.max(0, idx - 1))}
          disabled={idx === 0}
          className="rounded-lg border border-line px-3 py-2 text-xs font-medium transition hover:border-gold/60 disabled:opacity-40 sm:text-sm"
        >
          Previous
        </button>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={saveAndNext}
            disabled={idx === all.length - 1}
            className="rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-ink transition hover:bg-goldsoft disabled:opacity-50 sm:text-sm"
          >
            Save &amp; next
          </button>
          <button
            onClick={() => setShowSubmit(true)}
            disabled={!canEnd}
            className="rounded-lg bg-bad/90 px-4 py-2 text-xs font-semibold text-white transition hover:bg-bad disabled:cursor-not-allowed disabled:bg-panel2 disabled:text-mist sm:text-sm"
          >
            Submit
          </button>
        </div>
      </footer>

      {warning && (
        <div className="pointer-events-none absolute bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-gold/40 bg-gold/15 px-4 py-2 text-xs text-goldsoft">
          {warning}
        </div>
      )}

      {showSubmit && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-line bg-panel p-6">
            <h2 className="text-lg font-semibold">Submit the test?</h2>
            <p className="mt-1 text-sm text-mist">
              Once submitted you cannot change your answers.
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-ok/10 px-2 py-3">
                <p className="text-xl font-semibold text-ok">{stats.answered}</p>
                <p className="text-xs text-mist">Answered</p>
              </div>
              <div className="rounded-lg bg-bad/10 px-2 py-3">
                <p className="text-xl font-semibold text-bad">{stats.total - stats.answered}</p>
                <p className="text-xs text-mist">Unattempted</p>
              </div>
              <div className="rounded-lg bg-gold/10 px-2 py-3">
                <p className="text-xl font-semibold text-goldsoft">
                  {stats.markedOnly + stats.answeredMarked}
                </p>
                <p className="text-xs text-mist">Marked</p>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowSubmit(false)}
                className="flex-1 rounded-lg border border-line py-2.5 text-sm transition hover:border-gold/60"
              >
                Go back
              </button>
              <button
                onClick={submit}
                disabled={submitting}
                className="flex-1 rounded-lg bg-gold py-2.5 text-sm font-semibold text-ink transition hover:bg-goldsoft disabled:opacity-60"
              >
                {submitting ? "Submitting…" : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
