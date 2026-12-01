"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

export default function TestRunner({
  attemptId,
  testName,
  sections,
  initialAnswers,
  initialMarked,
  initialVisited,
  remainingSeconds,
}: Props) {
  const all = sections.flatMap((s) => s.questions);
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
  const sectionOf = (aq: Q) => sections.find((s) => s.questions.some((x) => x.id === aq.id));
  const currentSection = question ? sectionOf(question) : undefined;

  const counts = {
    answered: all.filter((q) => answers[q.id] !== null && answers[q.id] !== undefined).length,
    marked: all.filter((q) => marked[q.id]).length,
    visited: all.filter((q) => visited[q.id]).length,
  };
  const unattempted = all.length - counts.answered;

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

  useEffect(() => {
    if (warning) {
      const t = setTimeout(() => setWarning(null), 4000);
      return () => clearTimeout(t);
    }
  }, [warning]);

  if (!question) return <p className="p-10 text-mist">No questions found for this test.</p>;

  const select = (optionIndex: number) => {
    setAnswers((a) => ({ ...a, [question.id]: optionIndex }));
    persist(question.id, optionIndex, !!marked[question.id]);
  };

  const clear = () => {
    setAnswers((a) => ({ ...a, [question.id]: null }));
    persist(question.id, null, !!marked[question.id]);
  };

  const toggleMark = () => {
    const next = !marked[question.id];
    setMarked((m) => ({ ...m, [question.id]: next }));
    persist(question.id, answers[question.id] ?? null, next);
  };

  const goTo = (n: number) => {
    if (Number.isNaN(n)) return;
    const i = Math.min(Math.max(n, 1), all.length) - 1;
    visit(i);
    setGotoValue("");
    setPaletteOpen(false);
  };

  const canEnd = remaining <= 20 * 60;
  const selected = answers[question.id];

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* top bar */}
      <div className="sticky top-16 z-30 border-b border-line bg-ink/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div>
            <p className="text-sm font-medium">{testName}</p>
            <p className="text-xs text-mist">
              {currentSection?.name} · Q {idx + 1} of {all.length}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <button
              onClick={() => setPaletteOpen((v) => !v)}
              className="rounded-lg border border-line px-3 py-1.5 text-sm lg:hidden"
            >
              Palette
            </button>
            <div
              className={`rounded-lg border px-4 py-1.5 font-mono text-lg font-semibold tabular-nums ${
                remaining <= 300 ? "border-bad/60 bg-bad/10 text-bad" : "border-line bg-panel text-gold"
              }`}
            >
              {fmt(remaining)}
            </div>
            <button
              onClick={() => setShowSubmit(true)}
              disabled={!canEnd}
              title={canEnd ? "End the test" : "Available in the last 20 minutes"}
              className="rounded-lg bg-bad/90 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-bad disabled:cursor-not-allowed disabled:bg-panel2 disabled:text-mist"
            >
              End Test
            </button>
          </div>
        </div>
      </div>

      {warning && (
        <div className="mx-auto mt-3 max-w-7xl px-4">
          <p className="rounded-lg border border-gold/40 bg-gold/10 px-4 py-2 text-sm text-goldsoft">
            {warning}
          </p>
        </div>
      )}

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-5 lg:grid-cols-[280px_1fr]">
        {/* palette */}
        <aside
          className={`${
            paletteOpen ? "fixed inset-x-0 top-32 z-40 mx-4 max-h-[70vh] overflow-auto" : "hidden"
          } h-fit rounded-xl border border-line bg-panel p-4 lg:static lg:block`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Question palette</h2>
            <button onClick={() => setPaletteOpen(false)} className="text-xs text-mist lg:hidden">
              Close
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <span className="rounded bg-ok/15 px-2 py-1 text-center text-ok">Ans {counts.answered}</span>
            <span className="rounded bg-bad/10 px-2 py-1 text-center text-bad">Left {unattempted}</span>
            <span className="rounded bg-gold/10 px-2 py-1 text-center text-goldsoft">Mark {counts.marked}</span>
          </div>

          <div className="mt-4 space-y-4">
            {sections.map((s) => (
              <div key={s.id}>
                <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-mist">
                  {s.name}
                </p>
                <div className="grid grid-cols-5 gap-1.5">
                  {s.questions.map((q) => {
                    const i = all.findIndex((x) => x.id === q.id);
                    const isCurrent = i === idx;
                    const isMarked = !!marked[q.id];
                    const isAnswered = answers[q.id] !== null && answers[q.id] !== undefined;
                    const isVisited = !!visited[q.id];
                    const base = isAnswered
                      ? "border-ok/60 bg-ok/20 text-ok"
                      : isVisited
                        ? "border-bad/50 bg-bad/10 text-bad"
                        : "border-line bg-panel2 text-mist";
                    return (
                      <button
                        key={q.id}
                        onClick={() => visit(i)}
                        className={`relative h-8 rounded-md border text-xs font-medium transition ${base} ${
                          isMarked ? "ring-2 ring-gold ring-offset-1 ring-offset-panel" : ""
                        } ${isCurrent ? "outline outline-2 outline-white/70" : ""}`}
                      >
                        {q.position}
                        {isMarked && (
                          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-gold" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-line pt-3 text-[11px] leading-relaxed text-mist">
            <p>
              <span className="text-ok">Green</span> answered · <span className="text-bad">red</span>{" "}
              visited, not answered · gold ring marked · grey not visited
            </p>
          </div>
        </aside>

        {/* question */}
        <section className="rounded-xl border border-line bg-panel p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-panel2 px-2.5 py-0.5 text-mist">
              Q {idx + 1}
            </span>
            <span className="rounded-full bg-panel2 px-2.5 py-0.5 capitalize text-mist">
              {question.difficulty}
            </span>
            {question.topic && (
              <span className="rounded-full bg-panel2 px-2.5 py-0.5 text-mist">{question.topic}</span>
            )}
          </div>

          <div
            className="mt-4 select-none text-[17px] leading-relaxed"
            onCopy={(e) => e.preventDefault()}
          >
            {question.stem}
          </div>

          <div className="mt-6 space-y-2.5">
            {question.options.map((opt, i) => {
              const active = selected === i;
              return (
                <button
                  key={i}
                  onClick={() => select(i)}
                  className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left transition ${
                    active
                      ? "border-gold bg-gold/10"
                      : "border-line bg-panel2/60 hover:border-line/80 hover:bg-panel2"
                  }`}
                >
                  <span
                    className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs font-semibold ${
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

          {/* nav */}
          <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-line pt-5">
            <button
              onClick={() => visit(Math.max(0, idx - 1))}
              disabled={idx === 0}
              className="rounded-lg border border-line px-3 py-2 text-sm transition hover:border-gold/60 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => visit(Math.min(all.length - 1, idx + 1))}
              disabled={idx === all.length - 1}
              className="rounded-lg border border-line px-3 py-2 text-sm transition hover:border-gold/60 disabled:opacity-40"
            >
              Next
            </button>

            <button
              onClick={toggleMark}
              className={`rounded-lg border px-3 py-2 text-sm transition ${
                marked[question.id]
                  ? "border-gold bg-gold/15 text-goldsoft"
                  : "border-line hover:border-gold/60"
              }`}
            >
              {marked[question.id] ? "Unmark review" : "Mark for review"}
            </button>

            <button
              onClick={clear}
              disabled={selected === null || selected === undefined}
              className="rounded-lg border border-line px-3 py-2 text-sm transition hover:border-bad/60 disabled:opacity-40"
            >
              Clear
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                goTo(Number(gotoValue));
              }}
              className="ml-auto flex items-center gap-2"
            >
              <input
                value={gotoValue}
                onChange={(e) => setGotoValue(e.target.value.replace(/\D/g, ""))}
                placeholder="Q no."
                className="w-20 rounded-lg border border-line bg-panel2 px-2 py-2 text-sm outline-none focus:border-gold/60"
              />
              <button className="rounded-lg bg-panel2 px-3 py-2 text-sm transition hover:bg-line">
                GO
              </button>
            </form>
          </div>

          {/* section tabs */}
          <div className="mt-4 flex flex-wrap gap-2">
            {sections.map((s) => {
              const firstIdx = all.findIndex((x) => x.id === s.questions[0]?.id);
              const active = currentSection?.id === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => visit(firstIdx)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${
                    active
                      ? "border-gold/60 bg-gold/10 text-goldsoft"
                      : "border-line text-mist hover:text-white"
                  }`}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {showSubmit && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-line bg-panel p-6">
            <h2 className="text-lg font-semibold">Submit the test?</h2>
            <p className="mt-1 text-sm text-mist">
              Once submitted you cannot change your answers.
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-ok/10 px-2 py-3">
                <p className="text-xl font-semibold text-ok">{counts.answered}</p>
                <p className="text-xs text-mist">Answered</p>
              </div>
              <div className="rounded-lg bg-bad/10 px-2 py-3">
                <p className="text-xl font-semibold text-bad">{unattempted}</p>
                <p className="text-xs text-mist">Unattempted</p>
              </div>
              <div className="rounded-lg bg-gold/10 px-2 py-3">
                <p className="text-xl font-semibold text-goldsoft">{counts.marked}</p>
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
