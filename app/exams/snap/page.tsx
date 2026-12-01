import Link from "next/link";
import { notFound } from "next/navigation";
import { getExam, getSections, getTestsForExam } from "@/lib/queries";

export const metadata = { title: "SNAP 2026 Mock Test Series — TestKing" };

export default async function SnapSeriesPage() {
  const exam = await getExam("snap");
  if (!exam) notFound();

  const tests = await getTestsForExam(exam.id);
  const live = tests.filter((t) => t.status === "live");
  const upcoming = tests.filter((t) => t.status !== "live");
  const sections = live.length ? await getSections(live[0].id) : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <nav className="text-xs tracking-wide text-mist">
        <Link href="/exams" className="hover:text-gold">
          Exams
        </Link>
        <span className="mx-2 text-line">/</span>
        <span className="text-[#17150f]">SNAP</span>
      </nav>

      <div className="mt-8 flex flex-wrap items-start justify-between gap-8">
        <div className="max-w-2xl">
          <span className="text-[10px] uppercase tracking-[0.18em] text-ok">Live · free</span>
          <h1 className="mt-4 text-[2.3rem] leading-[1.08] tracking-tight sm:text-[2.9rem]">
            SNAP 2026 Mock Test Series
          </h1>
          <p className="mt-4 leading-[1.7] text-mist">
            Full-length 60-question papers in 60 minutes on the revised four-section pattern. +1 for
            correct, −0.25 for wrong, free navigation across sections — the same runner you will face
            in the test hall.
          </p>
        </div>
        <div className="border border-line bg-panel px-6 py-5 sm:min-w-[15rem]">
          <p className="label">Pattern</p>
          <p className="mt-2 font-mono text-sm">60 Q · 60 min · +1 / −0.25</p>
          <p className="label mt-5">Sections</p>
          <p className="mt-2 text-sm">4, no sectional limits</p>
        </div>
      </div>

      <div className="mt-14 grid gap-10 lg:grid-cols-[1.5fr_0.5fr]">
        <div>
          <h2 className="text-xl tracking-tight">
            {live.length} full-length mock{live.length === 1 ? "" : "s"}
          </h2>
          <div className="mt-4 border-t border-line">
            {live.map((t, i) => (
              <Link
                key={t.id}
                href={`/tests/${t.slug}`}
                className="group grid grid-cols-[auto_1fr_auto] items-baseline gap-5 border-b border-line py-5 transition hover:bg-panel2/40 sm:gap-7"
              >
                <span className="font-mono text-xs text-mist">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-serif text-xl leading-tight">{t.name}</span>
                    <span className="text-[10px] uppercase tracking-[0.16em] text-ok">
                      Full length
                    </span>
                  </span>
                  <span className="mt-1 block max-w-xl text-sm leading-relaxed text-mist">
                    {t.description}
                  </span>
                </span>
                <span className="justify-self-end text-right">
                  <span className="block font-mono text-xs text-mist">
                    {t.total_questions} Q · {t.duration_minutes} min
                  </span>
                  <span className="mt-1 block whitespace-nowrap text-sm font-medium text-gold">
                    Start free →
                  </span>
                </span>
              </Link>
            ))}
            {upcoming.map((t) => (
              <div
                key={t.id}
                className="grid grid-cols-[auto_1fr_auto] items-baseline gap-5 border-b border-line py-5 sm:gap-7"
              >
                <span className="font-mono text-xs text-mist">—</span>
                <div>
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-serif text-xl leading-tight text-mist">{t.name}</span>
                    <span className="text-[10px] uppercase tracking-[0.16em] text-mist">
                      Coming soon
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-mist">{t.description}</p>
                </div>
                <span className="justify-self-end font-mono text-xs text-mist">
                  {t.total_questions} Q · {t.duration_minutes} min
                </span>
              </div>
            ))}
          </div>
        </div>

        <aside className="h-fit border border-line bg-panel p-6">
          <h3 className="label">Section blueprint</h3>
          <div className="mt-2">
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
            <span className="font-mono text-sm">60 Q · 60 min</span>
          </div>
          <p className="mt-6 text-xs leading-[1.7] text-mist">
            Marking: +1 correct, −0.25 incorrect, 0 unattempted. This is a practice mock; it is not
            the official SNAP test and scores do not affect admission.
          </p>
        </aside>
      </div>
    </div>
  );
}
