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
    <div className="mx-auto max-w-4xl px-4 py-14">
      <p className="label">Dashboard</p>
      <h1 className="mt-3 text-[2.1rem] leading-tight tracking-tight">Hi, {name}</h1>
      <p className="mt-2 text-mist">Pick up where you left off, or start a fresh mock.</p>

      <h2 className="mt-12 text-lg tracking-tight">SNAP 2026</h2>
      <div className="mt-4 border-t border-line">
        {tests.map((t, i) => {
          const attempt = latestByTest.get(t.id);
          return (
            <div
              key={t.id}
              className="grid grid-cols-[auto_1fr_auto] items-center gap-5 border-b border-line py-5 sm:gap-7"
            >
              <span className="font-mono text-xs text-mist">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <h3 className="font-serif text-lg leading-tight">{t.name}</h3>
                  <span
                    className={`text-[10px] uppercase tracking-[0.16em] ${
                      t.status === "live" ? "text-ok" : "text-mist"
                    }`}
                  >
                    {t.status === "live" ? "Live" : "Coming soon"}
                  </span>
                  <span className="font-mono text-[11px] text-mist">
                    {t.total_questions} Q · {t.duration_minutes} min
                  </span>
                </div>
                {attempt?.status === "submitted" && (
                  <p className="mt-1 text-sm text-mist">
                    Last score{" "}
                    <span className="font-mono text-gold">{Number(attempt.score)}</span> /{" "}
                    {t.total_questions} · {attempt.correct_count} correct · {attempt.wrong_count}{" "}
                    wrong
                  </p>
                )}
                {attempt?.status === "in_progress" && (
                  <p className="mt-1 text-sm text-gold">In progress — timer running.</p>
                )}
              </div>

              <div className="justify-self-end">
                {t.status !== "live" ? (
                  <span className="text-xs text-mist">Soon</span>
                ) : attempt?.status === "in_progress" ? (
                  <Link
                    href={`/exam/take/${attempt.id}`}
                    className="bg-gold px-4 py-2 text-sm font-medium text-ink transition hover:bg-goldsoft"
                  >
                    Resume
                  </Link>
                ) : attempt?.status === "submitted" ? (
                  <div className="flex items-center gap-4">
                    <Link
                      href={`/results/${attempt.id}`}
                      className="border-b border-current pb-0.5 text-sm text-mist transition hover:text-gold"
                    >
                      Result
                    </Link>
                    <Link
                      href={`/tests/${t.slug}`}
                      className="bg-gold px-4 py-2 text-sm font-medium text-ink transition hover:bg-goldsoft"
                    >
                      Retake
                    </Link>
                  </div>
                ) : (
                  <Link
                    href={`/tests/${t.slug}`}
                    className="border border-line px-4 py-2 text-sm font-medium text-mist transition hover:border-gold hover:text-gold"
                  >
                    Start
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {attempts.length > 0 && (
        <>
          <h2 className="mt-14 text-lg tracking-tight">Attempt history</h2>
          <div className="mt-4 border-t border-line text-sm">
            {attempts.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-3"
              >
                <span className="text-mist">
                  {a.tests?.name ?? "SNAP mock"}
                  <span className="ml-2 font-mono text-[11px]">
                    {new Date(a.started_at).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </span>
                <span className="flex items-center gap-4">
                  {a.status === "submitted" ? (
                    <>
                      <span className="font-mono text-sm text-gold">{Number(a.score)} / 60</span>
                      <Link
                        href={`/results/${a.id}`}
                        className="border-b border-current pb-0.5 text-mist hover:text-gold"
                      >
                        Review
                      </Link>
                    </>
                  ) : (
                    <Link
                      href={`/exam/take/${a.id}`}
                      className="border-b border-current pb-0.5 text-gold"
                    >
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
