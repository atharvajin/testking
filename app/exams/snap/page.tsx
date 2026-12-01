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
      <nav className="text-sm text-mist">
        <Link href="/exams" className="hover:text-white">
          Exams
        </Link>
        <span className="mx-2">/</span>
        <span className="text-[#e7ebf3]">SNAP</span>
      </nav>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl">
          <span className="rounded-full bg-ok/15 px-2.5 py-0.5 text-xs font-medium text-ok">
            Live · Free
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            SNAP 2026 Mock Test Series
          </h1>
          <p className="mt-3 leading-relaxed text-mist">
            Full-length 60-question simulations in 60 minutes on the revised four-section pattern.
            +1 for correct, −0.25 for wrong, free navigation across sections — the same runner you
            will face in the test hall.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-panel px-5 py-4 text-sm">
          <p className="text-mist">Pattern</p>
          <p className="mt-1 font-semibold">60 Q · 60 min · +1 / −0.25</p>
          <p className="mt-3 text-mist">Sections</p>
          <p className="mt-1 font-medium">4, no sectional time limits</p>
        </div>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            {live.length} full-length mock{live.length === 1 ? "" : "s"}
          </h2>
          <div className="mt-4 space-y-3">
            {live.map((t) => (
              <Link
                key={t.id}
                href={`/tests/${t.slug}`}
                className="group flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-panel p-5 transition hover:border-gold/60"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-gold/10 px-2 py-0.5 text-[11px] font-medium text-goldsoft">
                      Full length
                    </span>
                    <span className="text-xs text-mist">
                      {t.total_questions} Q · {t.duration_minutes} min
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-medium">{t.name}</h3>
                  <p className="mt-0.5 text-sm text-mist">{t.description}</p>
                </div>
                <span className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink transition group-hover:bg-goldsoft">
                  Start free
                </span>
              </Link>
            ))}
            {upcoming.map((t) => (
              <div key={t.id} className="rounded-xl border border-line/60 bg-panel/40 p-5">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-panel2 px-2 py-0.5 text-[11px] font-medium text-mist">
                    Coming soon
                  </span>
                  <span className="text-xs text-mist">
                    {t.total_questions} Q · {t.duration_minutes} min
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-medium text-mist">{t.name}</h3>
                <p className="mt-0.5 text-sm text-mist">{t.description}</p>
              </div>
            ))}
          </div>
        </div>

        <aside className="h-fit rounded-xl border border-line bg-panel p-5">
          <h3 className="font-medium">Section blueprint</h3>
          <div className="mt-4 space-y-3">
            {sections.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-sm">
                <span className="text-mist">{s.name}</span>
                <span className="font-medium">{s.question_count} Q</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
            <span className="text-mist">Total</span>
            <span className="font-semibold">60 Q · 60 min</span>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-mist">
            Marking: +1 correct, −0.25 incorrect, 0 unattempted. This is a practice mock; it is not
            the official SNAP test and scores do not affect admission.
          </p>
        </aside>
      </div>
    </div>
  );
}
