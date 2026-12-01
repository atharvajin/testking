import Link from "next/link";
import { getExams, getTestsForExam } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

const PATTERN = [
  { name: "General English", q: 10, topics: "Grammar, vocabulary, idioms, error spotting" },
  {
    name: "Analytical & Logical Reasoning",
    q: 20,
    topics: "Puzzles, series, coding, blood relations, critical reasoning",
  },
  {
    name: "Quantitative, DI & DS",
    q: 20,
    topics: "Arithmetic, algebra, geometry, number system, data interpretation",
  },
  {
    name: "Ethics, Morality & Values",
    q: 10,
    topics: "Integrity, CSR, conflict of interest, workplace dilemmas",
  },
];

export default async function Home() {
  const exams = await getExams();
  const snap = exams.find((e) => e.slug === "snap");
  const snapTests = snap ? await getTestsForExam(snap.id) : [];
  const liveTest = snapTests.find((t) => t.status === "live");
  const comingSoon = exams.filter((e) => e.status === "coming_soon");

  const startHref = liveTest ? `/tests/${liveTest.slug}` : "/exams/snap";

  return (
    <div>
      <section className="glow border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-14 lg:grid-cols-[1.1fr_0.9fr] lg:pb-24 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-medium text-goldsoft">
              SNAP 2026 · New four-section pattern
            </span>
            <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Free SNAP 2026 mock tests on the{" "}
              <span className="text-gold">real exam interface</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-mist">
              60 questions, 60 minutes, +1 for correct and −0.25 for wrong. Same timer, question
              palette and section navigation as the actual test — plus step-by-step solutions and
              AI explanations after you submit.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={startHref}
                className="rounded-xl bg-gold px-6 py-3 font-semibold text-ink transition hover:bg-goldsoft"
              >
                Start Mock 1 free
              </Link>
              <Link
                href="/exams"
                className="rounded-xl border border-line px-6 py-3 font-medium transition hover:border-gold/60"
              >
                See all exams
              </Link>
            </div>
            <p className="mt-4 text-sm text-mist">
              Free account required. No card, no phone OTP. Unlimited attempts.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-panel/80 p-6 shadow-2xl shadow-black/40">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-mist">SNAP 2026 pattern</p>
              <span className="rounded-full bg-ok/15 px-2.5 py-0.5 text-xs font-medium text-ok">
                60 marks
              </span>
            </div>
            <dl className="mt-5 space-y-3">
              {PATTERN.map((s) => (
                <div key={s.name} className="flex items-start justify-between gap-4 border-b border-line/70 pb-3 last:border-0 last:pb-0">
                  <dt className="text-sm">
                    <span className="font-medium text-[#e7ebf3]">{s.name}</span>
                    <span className="mt-0.5 block text-xs text-mist">{s.topics}</span>
                  </dt>
                  <dd className="shrink-0 text-right">
                    <span className="text-lg font-semibold text-gold">{s.q}</span>
                    <span className="ml-1 text-xs text-mist">Q</span>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-panel2 px-3 py-2 text-sm">
              <span className="text-mist">Total</span>
              <span className="font-semibold">60 Q · 60 min · +1 / −0.25</span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-semibold tracking-tight">Inside every TestKing mock</h2>
        <p className="mt-2 max-w-2xl text-mist">
          Built to feel like the test hall, not a quiz website.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Real exam runner", "Countdown timer, question palette, mark-for-review and free section switching."],
            ["Exact marking", "+1 per correct answer, −0.25 per wrong, 0 for unattempted. No hidden scoring."],
            ["Submission guard", "End Test unlocks only in the last 20 minutes, just like the real interface."],
            ["Saved progress", "Answers persist server-side. Reconnect after a crash and resume where you left off."],
            ["Full solutions", "Every question opens with the correct option and why the others fail."],
            ["AI explanations", "Ask Gemini to break down any question concept, step by step, after the test."],
          ].map(([title, text]) => (
            <div key={title} className="rounded-xl border border-line bg-panel p-5">
              <h3 className="font-medium">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-panel/40">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">SNAP 2026 test series</h2>
              <p className="mt-2 text-mist">Full-length mocks on the revised pattern.</p>
            </div>
            <Link href="/exams/snap" className="text-sm font-medium text-gold hover:text-goldsoft">
              Open series →
            </Link>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {snapTests.map((t) => (
              <Link
                key={t.id}
                href={t.status === "live" ? `/tests/${t.slug}` : "/exams/snap"}
                className="group rounded-xl border border-line bg-panel p-5 transition hover:border-gold/50"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-gold/10 px-2.5 py-0.5 text-xs font-medium text-goldsoft">
                    {t.status === "live" ? "Live · Free" : "Coming soon"}
                  </span>
                  <span className="text-xs text-mist">
                    {t.total_questions} Q · {t.duration_minutes} min
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-medium">{t.name}</h3>
                <p className="mt-1 text-sm text-mist">{t.description}</p>
                <p className="mt-4 text-sm font-medium text-gold group-hover:text-goldsoft">
                  {t.status === "live" ? "Start now →" : "Notify me →"}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-semibold tracking-tight">Coming soon</h2>
        <p className="mt-2 text-mist">
          One exam done properly beats ten half-built. SNAP ships first; these follow.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {comingSoon.map((e) => (
            <div key={e.id} className="rounded-xl border border-line/70 bg-panel/50 p-4">
              <div className="flex items-center justify-between">
                <span className="font-medium">{e.name}</span>
                <span className="rounded-full bg-panel2 px-2 py-0.5 text-[11px] uppercase tracking-wide text-mist">
                  Soon
                </span>
              </div>
              <p className="mt-1 text-sm text-mist">{e.tagline}</p>
              <p className="mt-2 text-xs text-mist">
                {e.total_questions} Q · {e.duration_minutes} min
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-8">
        <h2 className="text-2xl font-semibold tracking-tight">Questions</h2>
        <div className="mt-6 divide-y divide-line rounded-xl border border-line bg-panel">
          {[
            [
              "Is TestKing really free?",
              "Yes. Create an account and every mock, solution and AI explanation is free. No card, no phone OTP, no paywall.",
            ],
            [
              "Is this the official SNAP interface?",
              "No. It is a faithful simulation of the official mock: 60-minute timer, question palette, mark-for-review and free section navigation. The official test may look slightly different.",
            ],
            [
              "How is the score calculated?",
              "+1 for each correct answer, −0.25 for each wrong answer and 0 for unattempted. No percentile is calculated for the mock, and the score does not affect admission.",
            ],
            [
              "Can I resume if my connection drops?",
              "Yes. Every answer is saved server-side as you go. Log back in and open the test to continue from where you stopped, until the 60 minutes are up.",
            ],
            [
              "Why only SNAP right now?",
              "Because content depth beats a long exam list. SNAP is built on the 2026 pattern; CAT, XAT and others are queued next.",
            ],
          ].map(([q, a]) => (
            <details key={q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none font-medium marker:hidden">
                <span className="flex items-center justify-between gap-4">
                  {q}
                  <span className="text-gold transition group-open:rotate-45">+</span>
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-mist">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="rounded-2xl border border-gold/25 bg-gradient-to-br from-gold/15 to-transparent p-8 text-center sm:p-12">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Sit your first SNAP mock in the next two minutes.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-mist">
            Create a free account, start the timer, and see exactly where your 60 minutes go.
          </p>
          <Link
            href="/register"
            className="mt-6 inline-block rounded-xl bg-gold px-6 py-3 font-semibold text-ink transition hover:bg-goldsoft"
          >
            Create free account
          </Link>
        </div>
      </section>
    </div>
  );
}
