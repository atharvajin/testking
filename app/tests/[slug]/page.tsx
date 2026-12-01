import Link from "next/link";
import { notFound } from "next/navigation";
import { getLatestAttempt, getSections, getTestBySlug } from "@/lib/queries";
import { startAttempt } from "@/lib/actions";

const RULES = [
  "The 60-minute timer starts only after you click Start Test.",
  "One question is shown at a time; use the palette to jump anywhere.",
  "+1 for a correct answer, −0.25 for a wrong answer, 0 if unattempted.",
  "Mark questions for review and return to them before submitting.",
  "Switch freely between the four sections; there are no sectional time limits.",
  "End Test unlocks in the last 20 minutes. The test auto-submits at 00:00.",
  "Answers save as you go, so you can resume if your connection drops.",
];

export default async function TestIntroPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const test = await getTestBySlug(slug);
  if (!test) notFound();

  const sections = await getSections(test.id);
  const attempt = await getLatestAttempt(test.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <nav className="text-xs tracking-wide text-mist">
        <Link href="/exams/snap" className="hover:text-gold">
          SNAP 2026
        </Link>
        <span className="mx-2 text-line">/</span>
        <span className="text-[#17150f]">{test.name}</span>
      </nav>

      <h1 className="mt-6 text-[2.2rem] leading-[1.1] tracking-tight sm:text-[2.6rem]">
        {test.name}
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed text-mist">{test.description}</p>

      <div className="mt-8 grid grid-cols-2 border-l border-t border-line sm:grid-cols-4">
        {[
          ["Questions", `${test.total_questions}`],
          ["Duration", `${test.duration_minutes} min`],
          ["Marking", "+1 / −0.25"],
          ["Sections", "4"],
        ].map(([label, value]) => (
          <div key={label} className="border-b border-r border-line bg-panel px-4 py-4">
            <p className="label">{label}</p>
            <p className="mt-2 font-mono text-base">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-10 md:grid-cols-[1.35fr_0.65fr]">
        <div>
          <h2 className="text-xl tracking-tight">Instructions</h2>
          <ol className="mt-5 border-t border-line">
            {RULES.map((r, i) => (
              <li key={r} className="flex gap-5 border-b border-line py-3.5 text-sm leading-relaxed">
                <span className="font-mono text-[11px] leading-6 text-gold">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-mist">{r}</span>
              </li>
            ))}
          </ol>

          <div className="mt-8 flex flex-wrap items-center gap-6">
            {attempt?.status === "in_progress" ? (
              <Link
                href={`/exam/take/${attempt.id}`}
                className="bg-gold px-7 py-3 text-sm font-semibold tracking-wide text-ink transition hover:bg-goldsoft"
              >
                Resume test
              </Link>
            ) : (
              <form action={startAttempt.bind(null, test.id)}>
                <button className="bg-gold px-7 py-3 text-sm font-semibold tracking-wide text-ink transition hover:bg-goldsoft">
                  Start Test
                </button>
              </form>
            )}
            {attempt?.status === "submitted" && (
              <Link
                href={`/results/${attempt.id}`}
                className="border-b border-current pb-0.5 text-sm font-medium text-mist transition hover:text-gold"
              >
                View last result
              </Link>
            )}
          </div>
          {attempt?.status === "submitted" && (
            <p className="mt-4 text-xs text-mist">
              Starting again creates a fresh attempt; your last result is kept.
            </p>
          )}
        </div>

        <aside className="h-fit border border-line bg-panel p-6">
          <h2 className="label">Sections</h2>
          <div className="mt-3">
            {sections.map((s) => (
              <div key={s.id} className="flex items-baseline gap-3 border-b border-line/70 py-3">
                <span className="text-sm leading-snug">{s.name}</span>
                <span className="mb-1 flex-1 border-b border-dotted border-line" />
                <span className="font-mono text-sm tabular-nums">{s.question_count}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="label">Total</span>
            <span className="font-mono text-sm">{test.total_questions}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
