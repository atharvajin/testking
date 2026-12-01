import Link from "next/link";
import { getExams } from "@/lib/queries";

export const metadata = { title: "Exams — TestKing" };

export default async function ExamsPage() {
  const exams = await getExams();
  const live = exams.filter((e) => e.status === "live");
  const soon = exams.filter((e) => e.status !== "live");

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Exams</h1>
      <p className="mt-2 max-w-2xl text-mist">
        TestKing builds one exam at a time. SNAP 2026 is live; everything else is queued.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {live.map((e) => (
          <Link
            key={e.id}
            href={`/exams/${e.slug}`}
            className="group rounded-2xl border border-gold/40 bg-gradient-to-br from-gold/10 to-panel p-6 transition hover:border-gold"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-ok/15 px-2.5 py-0.5 text-xs font-medium text-ok">
                Live · Free
              </span>
              <span className="text-xs text-mist">
                {e.total_questions} Q · {e.duration_minutes} min
              </span>
            </div>
            <h2 className="mt-4 text-2xl font-semibold">{e.name}</h2>
            <p className="mt-1 text-sm text-mist">{e.tagline}</p>
            <p className="mt-6 font-medium text-gold group-hover:text-goldsoft">Open test series →</p>
          </Link>
        ))}
      </div>

      <h2 className="mt-14 text-xl font-semibold tracking-tight">Coming soon</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {soon.map((e) => (
          <div key={e.id} className="rounded-xl border border-line/70 bg-panel/50 p-5">
            <div className="flex items-center justify-between">
              <span className="font-medium">{e.name}</span>
              <span className="rounded-full bg-panel2 px-2 py-0.5 text-[11px] uppercase tracking-wide text-mist">
                Soon
              </span>
            </div>
            <p className="mt-1 text-sm text-mist">{e.tagline}</p>
            <p className="mt-3 text-xs text-mist">
              {e.total_questions} Q · {e.duration_minutes} min
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
