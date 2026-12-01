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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-mist">{test?.name}</p>
          <h1 className="mt-2 text-[2.1rem] leading-none tracking-tight">Result</h1>
        </div>
        <div className="flex items-center gap-5 text-sm">
          <Link
            href="/dashboard"
            className="border-b border-current pb-0.5 text-mist transition hover:text-gold"
          >
            Dashboard
          </Link>
          <Link
            href={`/tests/${test?.slug}`}
            className="bg-gold px-4 py-2 font-medium text-ink transition hover:bg-goldsoft"
          >
            Retake
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-8 sm:grid-cols-[1.2fr_1fr] sm:items-end">
        <div>
          <p className="label">Net score</p>
          <p className="mt-2 font-serif text-[4rem] leading-none tracking-tight text-gold">
            {score}
            <span className="ml-1 font-mono text-sm text-mist">/ {total}</span>
          </p>
          <p className="mt-3 text-sm text-mist">
            Accuracy {accuracy}% · +1 / −0.25
            {attempt.tab_switches > 0 && (
              <span className="text-gold"> · tab switches {attempt.tab_switches}</span>
            )}
          </p>
        </div>
        <div className="grid grid-cols-3 divide-x divide-line border-y border-line">
          {[
            ["Correct", correct, "text-ok"],
            ["Wrong", wrong, "text-bad"],
            ["Skipped", unattempted, "text-mist"],
          ].map(([label, value, tone]) => (
            <div key={label as string} className="px-3 py-4 text-center">
              <p className={`font-mono text-2xl ${tone as string}`}>{value as number}</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-mist">
                {label as string}
              </p>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-4 text-xs text-mist">
        Practice mock. No percentile is calculated and the score does not affect admission.
      </p>

      <div className="mt-12">
        <h2 className="label">Section-wise</h2>
        <div className="mt-3 border-t border-line">
          {sectionStats.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line py-3 text-sm"
            >
              <span>{s.name}</span>
              <span className="ml-auto flex items-baseline gap-3 whitespace-nowrap font-mono text-xs sm:gap-5">
                <span className="text-ok">{s.correct} ok</span>
                <span className="text-bad">{s.wrong} wrong</span>
                <span className="w-16 text-right text-[13px] text-[#17150f]">
                  {s.score} / {s.total}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <h2 className="mt-14 text-xl tracking-tight">Review every question</h2>
      <div className="mt-6 space-y-10">
        {sections.map((s) => (
          <div key={s.id}>
            <h3 className="label border-b border-line pb-2">{s.name}</h3>
            <div className="divide-y divide-line">
              {s.questions.map((q, qi) => {
                const sel = answers.get(q.id);
                const answered = sel !== null && sel !== undefined;
                const isCorrect = answered && sel === q.correct_index;
                return (
                  <div key={q.id} className="py-6">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-mono text-[11px] text-gold">
                        Q {String((sectionStart.get(s.id) ?? 0) + qi + 1).padStart(2, "0")}
                      </span>
                      {q.topic && (
                        <span className="text-[10px] uppercase tracking-[0.14em] text-mist">
                          {q.topic}
                        </span>
                      )}
                      <span
                        className={`ml-auto text-[10px] uppercase tracking-[0.14em] ${
                          !answered ? "text-mist" : isCorrect ? "text-ok" : "text-bad"
                        }`}
                      >
                        {!answered ? "Unattempted" : isCorrect ? "Correct" : "Incorrect"}
                      </span>
                    </div>

                    <p className="mt-3 font-serif text-[17px] leading-[1.5]">{q.stem}</p>

                    <div className="mt-4 space-y-1.5">
                      {q.options.map((opt, i) => {
                        const isRight = i === q.correct_index;
                        const picked = sel === i;
                        return (
                          <div
                            key={i}
                            className={`flex items-start gap-3 border-l-2 px-3 py-1.5 text-sm ${
                              isRight
                                ? "border-l-ok bg-ok/[0.07]"
                                : picked
                                  ? "border-l-bad bg-bad/[0.06]"
                                  : "border-l-transparent"
                            }`}
                          >
                            <span className="mt-0.5 font-mono text-[11px] text-mist">
                              {String.fromCharCode(65 + i)}
                            </span>
                            <span className="leading-relaxed">{opt}</span>
                            {isRight && (
                              <span className="ml-auto shrink-0 text-[10px] uppercase tracking-[0.14em] text-ok">
                                Correct
                              </span>
                            )}
                            {picked && !isRight && (
                              <span className="ml-auto shrink-0 text-[10px] uppercase tracking-[0.14em] text-bad">
                                Your answer
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <p className="mt-4 border-l-2 border-line pl-4 text-sm leading-[1.7] text-mist">
                        {q.explanation}
                      </p>
                    )}

                    <AiExplain questionId={q.id} />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
