import Link from "next/link";
import { getExams } from "@/lib/queries";

export const metadata = { title: "Exams — TestKing" };

export default async function ExamsPage() {
  const exams = await getExams();
  const live = exams.filter((e) => e.status === "live");
  const soon = exams.filter((e) => e.status !== "live");

  return (
    <div className="mx-auto max-w-5xl px-4 py-14">
      <p className="label">Exam library</p>
      <h1 className="mt-4 text-[2.2rem] leading-tight tracking-tight sm:text-[2.6rem]">Exams</h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-mist">
        TestKing builds one exam at a time. SNAP 2026 is live; everything else is queued.
      </p>

      <div className="mt-12 space-y-4">
        {live.map((e) => (
          <Link
            key={e.id}
            href={`/exams/${e.slug}`}
            className="group flex flex-wrap items-start justify-between gap-6 border border-line bg-panel p-6 transition hover:border-gold/60 sm:p-8"
          >
            <div>
              <span className="text-[10px] uppercase tracking-[0.18em] text-ok">Live · free</span>
              <h2 className="mt-3 font-serif text-3xl leading-tight">{e.name}</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-mist">{e.tagline}</p>
              <p className="mt-5 text-sm font-medium text-gold">Open test series →</p>
            </div>
            <div className="font-mono text-xs leading-relaxed text-mist sm:text-right">
              <p>{e.total_questions} questions</p>
              <p>{e.duration_minutes} minutes</p>
              <p>4 sections</p>
            </div>
          </Link>
        ))}
      </div>

      <h2 className="mt-16 text-xl tracking-tight">Queued next</h2>
      <div className="mt-5 border-t border-line">
        {soon.map((e, i) => (
          <div
            key={e.id}
            className="grid grid-cols-[auto_1fr_auto] items-baseline gap-5 border-b border-line py-4"
          >
            <span className="font-mono text-[11px] text-mist">
              {String(i + 2).padStart(2, "0")}
            </span>
            <div>
              <p className="text-[15px]">{e.name}</p>
              <p className="mt-0.5 text-xs text-mist">{e.tagline}</p>
            </div>
            <span className="justify-self-end font-mono text-[11px] text-mist">
              {e.total_questions} Q · {e.duration_minutes} min
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
