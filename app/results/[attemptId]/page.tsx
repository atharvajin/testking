import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AiExplain from "@/components/AiExplain";
import type { AnswerRow } from "@/lib/types";

type DbQuestion = {
  id: string;
  position: number;
  stem: string;
  options: string[];
  correct_index: number;
  explanation: string | null;
  topic: string | null;
  difficulty: string;
};

type DbSection = {
  id: string;
  name: string;
  questions: DbQuestion[];
};

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("attempts")
    .select("*, tests(name, slug)")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!attempt) notFound();
  if (attempt.status !== "submitted") redirect(`/exam/take/${attemptId}`);

  const { data: sectionRows } = await supabase
    .from("sections")
    .select("id, name, questions(id, position, stem, options, correct_index, explanation, topic, difficulty)")
    .eq("test_id", attempt.test_id)
    .order("sort_order");

  const { data: answerRows } = await supabase
    .from("attempt_answers")
    .select("question_id, selected_index, marked, visited")
    .eq("attempt_id", attemptId);

  const answers = new Map<string, number | null>();
  (answerRows as AnswerRow[] | null)?.forEach((a) => answers.set(a.question_id, a.selected_index));

  const sections = ((sectionRows ?? []) as unknown as DbSection[]).map((s) => ({
    id: s.id,
    name: s.name,
    questions: [...(s.questions ?? [])].sort((a, b) => a.position - b.position),
  }));

  const sectionStart = new Map<string, number>();
  {
    let acc = 0;
    for (const s of sections) {
      sectionStart.set(s.id, acc);
      acc += s.questions.length;
    }
  }

  const total = sections.reduce((n, s) => n + s.questions.length, 0);
  const score = Number(attempt.score ?? 0);
  const correct = attempt.correct_count ?? 0;
  const wrong = attempt.wrong_count ?? 0;
  const unattempted = attempt.unattempted_count ?? 0;
  const attempted = correct + wrong;
  const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0;

  const sectionStats = sections.map((s) => {
    let c = 0;
    let w = 0;
    for (const q of s.questions) {
      const sel = answers.get(q.id);
      if (sel === null || sel === undefined) continue;
      if (sel === q.correct_index) c++;
      else w++;
    }
    return { id: s.id, name: s.name, total: s.questions.length, correct: c, wrong: w, score: c - 0.25 * w };
  });

  const test = attempt.tests as unknown as { name: string; slug: string };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-mist">{test?.name}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Result</h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard"
            className="rounded-lg border border-line px-4 py-2 text-sm transition hover:border-gold/60"
          >
            Dashboard
          </Link>
          <Link
            href={`/tests/${test?.slug}`}
            className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink transition hover:bg-goldsoft"
          >
            Retake
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-gold/40 bg-gold/10 p-5">
          <p className="text-xs text-goldsoft">Net score</p>
          <p className="mt-1 text-3xl font-bold text-gold">
            {score}
            <span className="text-base font-medium text-mist"> / {total}</span>
          </p>
        </div>
        <div className="rounded-xl border border-line bg-panel p-5">
          <p className="text-xs text-mist">Correct</p>
          <p className="mt-1 text-3xl font-bold text-ok">{correct}</p>
        </div>
        <div className="rounded-xl border border-line bg-panel p-5">
          <p className="text-xs text-mist">Wrong (−0.25)</p>
          <p className="mt-1 text-3xl font-bold text-bad">{wrong}</p>
        </div>
        <div className="rounded-xl border border-line bg-panel p-5">
          <p className="text-xs text-mist">Unattempted</p>
          <p className="mt-1 text-3xl font-bold text-mist">{unattempted}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-mist">
        <span>Accuracy: {accuracy}%</span>
        <span>•</span>
        <span>Marking: +1 / −0.25</span>
        {attempt.tab_switches > 0 && (
          <>
            <span>•</span>
            <span className="text-goldsoft">Tab switches logged: {attempt.tab_switches}</span>
          </>
        )}
      </div>
      <p className="mt-2 text-xs text-mist">
        This is a practice mock. No percentile is calculated and the score does not affect admission.
      </p>

      <div className="mt-8 rounded-xl border border-line bg-panel">
        <h2 className="border-b border-line px-5 py-4 font-medium">Section-wise</h2>
        <div className="divide-y divide-line">
          {sectionStats.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <span className="text-mist">{s.name}</span>
              <span className="flex items-center gap-4">
                <span className="text-ok">{s.correct} correct</span>
                <span className="text-bad">{s.wrong} wrong</span>
                <span className="w-20 text-right font-medium">
                  {s.score} / {s.total}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <h2 className="mt-10 text-xl font-semibold tracking-tight">Review every question</h2>
      <div className="mt-4 space-y-4">
        {sections.map((s) => (
          <div key={s.id} className="space-y-4">
            <h3 className="text-sm font-medium uppercase tracking-wide text-mist">{s.name}</h3>
            {s.questions.map((q, qi) => {
              const sel = answers.get(q.id);
              const answered = sel !== null && sel !== undefined;
              const isCorrect = answered && sel === q.correct_index;
              return (
                <div key={q.id} className="rounded-xl border border-line bg-panel p-5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-full bg-panel2 px-2 py-0.5 text-mist">
                      Q {(sectionStart.get(s.id) ?? 0) + qi + 1}
                    </span>
                    {q.topic && <span className="rounded-full bg-panel2 px-2 py-0.5 text-mist">{q.topic}</span>}
                    <span
                      className={`ml-auto rounded-full px-2 py-0.5 font-medium ${
                        !answered
                          ? "bg-panel2 text-mist"
                          : isCorrect
                            ? "bg-ok/15 text-ok"
                            : "bg-bad/15 text-bad"
                      }`}
                    >
                      {!answered ? "Unattempted" : isCorrect ? "Correct" : "Incorrect"}
                    </span>
                  </div>

                  <p className="mt-3 text-[15px] leading-relaxed">{q.stem}</p>

                  <div className="mt-4 space-y-2">
                    {q.options.map((opt, i) => {
                      const isRight = i === q.correct_index;
                      const picked = sel === i;
                      return (
                        <div
                          key={i}
                          className={`flex items-start gap-3 rounded-lg border px-3 py-2 text-sm ${
                            isRight
                              ? "border-ok/60 bg-ok/10"
                              : picked
                                ? "border-bad/60 bg-bad/10"
                                : "border-line/70"
                          }`}
                        >
                          <span className="font-semibold text-mist">{String.fromCharCode(65 + i)}</span>
                          <span>{opt}</span>
                          {isRight && <span className="ml-auto text-xs font-medium text-ok">Correct</span>}
                          {picked && !isRight && (
                            <span className="ml-auto text-xs font-medium text-bad">Your answer</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <p className="mt-4 rounded-lg bg-panel2 px-4 py-3 text-sm leading-relaxed text-mist">
                      {q.explanation}
                    </p>
                  )}

                  <AiExplain questionId={q.id} />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
