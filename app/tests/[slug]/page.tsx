import Link from "next/link";
import { notFound } from "next/navigation";
import { getLatestAttempt, getSections, getTestBySlug } from "@/lib/queries";
import { startAttempt } from "@/lib/actions";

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
      <nav className="text-sm text-mist">
        <Link href="/exams/snap" className="hover:text-white">
          SNAP 2026
        </Link>
        <span className="mx-2">/</span>
        <span className="text-[#e7ebf3]">{test.name}</span>
      </nav>

      <h1 className="mt-5 text-3xl font-semibold tracking-tight">{test.name}</h1>
      <p className="mt-2 text-mist">{test.description}</p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Questions", `${test.total_questions}`],
          ["Duration", `${test.duration_minutes} min`],
          ["Marking", "+1 / −0.25"],
          ["Sections", "4"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-panel px-4 py-3">
            <p className="text-xs text-mist">{label}</p>
            <p className="mt-1 font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-[1.3fr_0.7fr]">
        <div className="rounded-xl border border-line bg-panel p-6">
          <h2 className="font-medium">Instructions</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-mist">
            <li>• The 60-minute timer starts only after you click Start Test.</li>
            <li>• One question is shown at a time; use the palette to jump anywhere.</li>
            <li>• +1 for a correct answer, −0.25 for a wrong answer, 0 if unattempted.</li>
            <li>• Mark questions for review and return to them before submitting.</li>
            <li>• Switch freely between the four sections; there are no sectional time limits.</li>
            <li>• End Test unlocks in the last 20 minutes. The test auto-submits at 00:00.</li>
            <li>• Answers save as you go, so you can resume if your connection drops.</li>
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {attempt?.status === "in_progress" ? (
              <Link
                href={`/exam/take/${attempt.id}`}
                className="rounded-xl bg-gold px-6 py-3 font-semibold text-ink transition hover:bg-goldsoft"
              >
                Resume test
              </Link>
            ) : (
              <form action={startAttempt.bind(null, test.id)}>
                <button className="rounded-xl bg-gold px-6 py-3 font-semibold text-ink transition hover:bg-goldsoft">
                  Start Test
                </button>
              </form>
            )}
            {attempt?.status === "submitted" && (
              <Link
                href={`/results/${attempt.id}`}
                className="rounded-xl border border-line px-6 py-3 font-medium transition hover:border-gold/60"
              >
                View last result
              </Link>
            )}
          </div>
          {attempt?.status === "submitted" && (
            <p className="mt-3 text-sm text-mist">
              Starting again creates a fresh attempt; your last result is kept.
            </p>
          )}
        </div>

        <aside className="h-fit rounded-xl border border-line bg-panel p-6">
          <h2 className="font-medium">Sections</h2>
          <div className="mt-4 space-y-3 text-sm">
            {sections.map((s) => (
              <div key={s.id} className="flex items-start justify-between gap-3">
                <span className="text-mist">{s.name}</span>
                <span className="shrink-0 font-medium">{s.question_count}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
            <span className="text-mist">Total</span>
            <span className="font-semibold">{test.total_questions}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
