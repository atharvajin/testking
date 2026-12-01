import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAttemptsForUser, getExams, getTestsForExam } from "@/lib/queries";

export const metadata = { title: "Dashboard — TestKing" };

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const exams = await getExams();
  const snap = exams.find((e) => e.slug === "snap");
  const tests = snap ? await getTestsForExam(snap.id) : [];
  const attempts = await getAttemptsForUser();

  const latestByTest = new Map<string, (typeof attempts)[number]>();
  for (const a of attempts) {
    if (!latestByTest.has(a.test_id)) latestByTest.set(a.test_id, a);
  }

  const name = (user.user_metadata?.full_name as string | undefined) || user.email;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Hi, {name}</h1>
      <p className="mt-2 text-mist">Pick up where you left off, or start a fresh mock.</p>

      <h2 className="mt-10 text-lg font-semibold">SNAP 2026</h2>
      <div className="mt-4 space-y-3">
        {tests.map((t) => {
          const attempt = latestByTest.get(t.id);
          return (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-panel p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      t.status === "live"
                        ? "bg-ok/15 text-ok"
                        : "bg-panel2 text-mist"
                    }`}
                  >
                    {t.status === "live" ? "Live" : "Coming soon"}
                  </span>
                  <span className="text-xs text-mist">
                    {t.total_questions} Q · {t.duration_minutes} min
                  </span>
                </div>
                <h3 className="mt-2 font-medium">{t.name}</h3>
                {attempt?.status === "submitted" && (
                  <p className="mt-1 text-sm text-mist">
                    Last score: <span className="text-gold">{Number(attempt.score)}</span> /{" "}
                    {t.total_questions} · {attempt.correct_count} correct, {attempt.wrong_count} wrong
                  </p>
                )}
                {attempt?.status === "in_progress" && (
                  <p className="mt-1 text-sm text-goldsoft">Test in progress — timer running.</p>
                )}
              </div>

              <div className="flex gap-2">
                {t.status !== "live" ? (
                  <span className="rounded-lg border border-line px-4 py-2 text-sm text-mist">
                    Coming soon
                  </span>
                ) : attempt?.status === "in_progress" ? (
                  <Link
                    href={`/exam/take/${attempt.id}`}
                    className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink hover:bg-goldsoft"
                  >
                    Resume
                  </Link>
                ) : attempt?.status === "submitted" ? (
                  <>
                    <Link
                      href={`/results/${attempt.id}`}
                      className="rounded-lg border border-line px-4 py-2 text-sm hover:border-gold/60"
                    >
                      View result
                    </Link>
                    <Link
                      href={`/tests/${t.slug}`}
                      className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink hover:bg-goldsoft"
                    >
                      Retake
                    </Link>
                  </>
                ) : (
                  <Link
                    href={`/tests/${t.slug}`}
                    className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink hover:bg-goldsoft"
                  >
                    Start test
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {attempts.length > 0 && (
        <>
          <h2 className="mt-12 text-lg font-semibold">Attempt history</h2>
          <div className="mt-4 divide-y divide-line rounded-xl border border-line bg-panel text-sm">
            {attempts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <span className="text-mist">
                  {a.tests?.name ?? "SNAP mock"} ·{" "}
                  {new Date(a.started_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                <span className="flex items-center gap-3">
                  {a.status === "submitted" ? (
                    <>
                      <span className="font-medium text-gold">{Number(a.score)} / 60</span>
                      <Link href={`/results/${a.id}`} className="text-goldsoft hover:text-gold">
                        Review
                      </Link>
                    </>
                  ) : (
                    <Link href={`/exam/take/${a.id}`} className="text-goldsoft hover:text-gold">
                      Resume
                    </Link>
                  )}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
