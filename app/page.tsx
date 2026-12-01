import Link from "next/link";
import { getExams, getTestsForExam } from "@/lib/queries";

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

const FEATURES: [string, string, string][] = [
  ["01", "Exam runner", "Countdown timer, question palette, mark-for-review, free section switching."],
  ["02", "Exact marking", "+1 correct, −0.25 wrong, 0 unattempted. No hidden scoring."],
  ["03", "Submission guard", "End Test unlocks only in the last 20 minutes, as in the real interface."],
  ["04", "Saved progress", "Answers persist server-side. Reconnect and resume where you stopped."],
  ["05", "Full solutions", "Every question carries the correct option and why the others fail."],
  ["06", "AI explanations", "Ask Gemini to break down any question, step by step, after the test."],
];

export default async function Home() {
  const exams = await getExams();
  const snap = exams.find((e) => e.slug === "snap");
  const snapTests = snap ? await getTestsForExam(snap.id) : [];
  const liveTest = snapTests.find((t) => t.status === "live");
  const comingSoon = exams.filter((e) => e.status === "coming_soon");
  const liveCount = snapTests.filter((t) => t.status === "live").length;

  const startHref = liveTest ? `/tests/${liveTest.slug}` : "/exams/snap";

  return (
    <div>
      {/* ── Hero */}
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-14 px-4 pb-16 pt-14 lg:grid-cols-[1.15fr_0.85fr] lg:pb-20 lg:pt-20">
          <div>
            <span className="flex items-center gap-3">
              <span className="h-px w-10 bg-gold" />
              <span className="label">SNAP 2026 · four sections · 60 minutes</span>
            </span>
            <h1 className="mt-7 font-serif text-[2.6rem] leading-[1.02] tracking-[-0.02em] sm:text-[3.6rem]">
              Free SNAP 2026 mocks on the{" "}
              <span className="italic text-gold">real exam interface</span>.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.7] text-mist">
              60 questions, 60 minutes, +1 for correct and −0.25 for wrong. The same timer, question
              palette and section navigation as the actual test — with step-by-step solutions and AI
              explanations after you submit.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link
                href={startHref}
                className="bg-gold px-7 py-3 text-sm font-semibold tracking-wide text-ink transition hover:bg-goldsoft"
              >
                Start Mock 1 free
              </Link>
              <Link
                href="/exams"
                className="border-b border-current pb-0.5 text-sm font-medium text-mist transition hover:text-gold"
              >
                See all exams
              </Link>
            </div>
            <p className="mt-5 text-xs tracking-wide text-mist">
              Free account required · No card · No phone OTP · Unlimited attempts
            </p>
          </div>

          {/* Spec sheet */}
          <div className="h-fit border border-line bg-panel p-6 sm:p-7">
            <div className="flex items-baseline justify-between border-b border-line pb-4">
              <p className="label">SNAP 2026 pattern</p>
              <span className="font-mono text-[11px] text-ok">60 marks</span>
            </div>
            <dl className="mt-2">
              {PATTERN.map((s) => (
                <div key={s.name} className="flex items-baseline gap-3 border-b border-line/70 py-3.5">
                  <dt className="text-sm leading-snug">{s.name}</dt>
                  <span className="mb-1 flex-1 border-b border-dotted border-line" />
                  <dd className="font-mono text-sm tabular-nums">{s.q}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex items-baseline justify-between font-mono text-[12px]">
              <span className="label">Total</span>
              <span>60 Q · 60 min · +1 / −0.25</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── What's inside */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl tracking-tight sm:text-[28px]">Inside every mock</h2>
          <p className="label hidden sm:block">Six things that matter</p>
        </div>
        <div className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([n, title, text]) => (
            <div key={n} className="border-t border-line py-5">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[11px] text-gold">{n}</span>
                <h3 className="text-lg">{title}</h3>
              </div>
              <p className="mt-2 pl-[calc(1.75rem)] text-sm leading-relaxed text-mist">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Series */}
      <section className="border-y border-line bg-panel/60">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl tracking-tight sm:text-[28px]">SNAP 2026 test series</h2>
              <p className="mt-2 text-sm text-mist">
                {liveCount} full-length paper{liveCount === 1 ? "" : "s"} on the revised pattern, all
                free.
              </p>
            </div>
            <Link
              href="/exams/snap"
              className="border-b border-current pb-0.5 text-sm font-medium text-gold hover:text-goldsoft"
            >
              Open series
            </Link>
          </div>

          <div className="mt-8 border-t border-line">
            {snapTests.map((t, i) => (
              <Link
                key={t.id}
                href={t.status === "live" ? `/tests/${t.slug}` : "/exams/snap"}
                className="group grid grid-cols-[auto_1fr_auto] items-baseline gap-5 border-b border-line py-5 transition hover:bg-panel2/50 sm:gap-8"
              >
                <span className="font-mono text-xs text-mist">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>
                  <span className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-serif text-xl leading-tight">{t.name}</span>
                    <span
                      className={`text-[10px] uppercase tracking-[0.16em] ${
                        t.status === "live" ? "text-ok" : "text-mist"
                      }`}
                    >
                      {t.status === "live" ? "Live · free" : "Coming soon"}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm text-mist">{t.description}</span>
                </span>
                <span className="justify-self-end text-right">
                  <span className="block font-mono text-xs text-mist">
                    {t.total_questions} Q · {t.duration_minutes} min
                  </span>
                  <span className="mt-1 block text-sm font-medium text-gold opacity-0 transition group-hover:opacity-100">
                    {t.status === "live" ? "Start →" : "Notify →"}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Coming soon */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl tracking-tight sm:text-[28px]">Queued next</h2>
          <p className="max-w-md text-sm text-mist">
            One exam done properly beats ten half-built. SNAP ships first; these follow in order.
          </p>
        </div>
        <div className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {comingSoon.map((e) => (
            <div key={e.id} className="flex items-baseline justify-between border-t border-line py-4">
              <div>
                <p className="text-[15px]">{e.name}</p>
                <p className="mt-0.5 text-xs text-mist">{e.tagline}</p>
              </div>
              <span className="label shrink-0 pl-4">Soon</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── FAQ */}
      <section className="mx-auto max-w-6xl px-4 pb-4">
        <div className="max-w-3xl">
          <h2 className="text-2xl tracking-tight sm:text-[28px]">Questions</h2>
          <div className="mt-6 border-t border-line">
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
            <details key={q} className="group border-b border-line px-1 py-5">
              <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 marker:hidden">
                <span className="text-[15px]">{q}</span>
                <span className="font-mono text-sm text-gold transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-[1.7] text-mist">{a}</p>
            </details>
          ))}
        </div>
        </div>
      </section>

      {/* ── Closing */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="border border-line bg-panel px-6 py-12 text-center sm:px-12">
          <p className="label">No card · No paywall</p>
          <h2 className="mx-auto mt-4 max-w-2xl text-3xl leading-tight tracking-tight sm:text-[38px]">
            Sit your first SNAP mock in the next two minutes.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-mist">
            Create a free account, start the timer, and see exactly where your 60 minutes go.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-block bg-gold px-7 py-3 text-sm font-semibold tracking-wide text-ink transition hover:bg-goldsoft"
          >
            Create free account
          </Link>
        </div>
      </section>
    </div>
  );
}
