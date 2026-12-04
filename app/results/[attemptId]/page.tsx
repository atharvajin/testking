import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import type { AnswerRow, AttemptContent } from "@/lib/types";
import { UUID } from "@/lib/exam";
import { sectionStyle, expectedMark, signed } from "@/lib/presentation";
import {
  formatDuration,
  marksPerMinute,
  targetSeconds,
  timeSinks,
  whatIfSkipWrong,
} from "@/lib/analytics";
import { getAllColleges, getCutoff } from "@/lib/colleges";
import ScoreCard from "@/components/ScoreCard";
import ResultReview from "@/components/ResultReview";
import ShareResult from "@/components/ShareResult";
import GuestClaim from "@/components/GuestClaim";
import { isGuest } from "@/lib/guest-access";
import type { ReviewItem } from "@/components/ResultReview";
import type { Standing } from "@/lib/types";

export default async function ResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ unsaved?: string; college?: string }>;
}) {
  const { attemptId } = await params;
  if (!UUID.test(attemptId)) notFound();
  const { unsaved, college: selectedCollege } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");
  if (isGuest(user)) return <GuestClaim attemptId={attemptId} next={`/results/${attemptId}${unsaved === "1" ? "?unsaved=1" : ""}`} />;
  const { data: attempt, error } = await supabase
    .from("attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error("Could not load your result.");
  if (!attempt) notFound();
  if (attempt.status !== "submitted") redirect("/exam/take/" + attemptId);
  const [contentResult, answerResult] = await Promise.all([
    supabase.rpc("get_exam_content", { p_attempt_id: attemptId }),
    supabase
      .from("attempt_answers")
      .select("question_id,selected_index,marked,visited,time_ms")
      .eq("attempt_id", attemptId),
  ]);
  if (contentResult.error || answerResult.error || !contentResult.data)
    throw new Error("Could not load your question review.");
  const content = contentResult.data as AttemptContent;
  const answers = new Map(
    (answerResult.data as AnswerRow[]).map((a) => [a.question_id, a]),
  );
  const durationSeconds = Math.max(
    0,
    (new Date(attempt.deadline_at).getTime() -
      new Date(attempt.started_at).getTime()) /
      1000,
  );
  const target = targetSeconds(
    durationSeconds || 3600,
    Number(attempt.total_questions) || 60,
  );
  let number = 0;
  const items: ReviewItem[] = content.sections.flatMap((s) =>
    [...s.questions]
      .filter(Boolean)
      .sort((a, b) => a.position - b.position)
      .map((q) => {
        const row = answers.get(q.id);
        const timeMs = Number(row?.time_ms ?? 0);
        return {
          ...q,
          number: ++number,
          sectionName: s.name,
          sectionSlug: s.slug,
          selectedIndex: row?.selected_index ?? null,
          marked: row?.marked ?? false,
          attemptId,
          timeMs,
          slow: timeMs > 0 && timeMs / 1000 > target * 1.5,
        };
      }),
  );
  const topicMap = new Map<string, { topic: string; total: number; right: number; wrong: number; left: number }>();
  for (const q of items) {
    const topic = q.topic ?? "General";
    const cur = topicMap.get(topic) || { topic, total: 0, right: 0, wrong: 0, left: 0 };
    cur.total++;
    if (q.selectedIndex === null) cur.left++;
    else if (q.selectedIndex === q.correct_index) cur.right++;
    else cur.wrong++;
    topicMap.set(topic, cur);
  }
  const topicStats = [...topicMap.values()].sort((a, b) => b.wrong - a.wrong || b.left - a.left);
  const correctMark = Number(attempt.correct_mark);
  const wrongMark = Number(attempt.wrong_mark);
  const sections = content.sections.map((s) => {
    const rows = items.filter((q) => q.sectionName === s.name);
    const correct = rows.filter(
      (q) => q.selectedIndex === q.correct_index,
    ).length;
    const wrong = rows.filter(
      (q) => q.selectedIndex !== null && q.selectedIndex !== q.correct_index,
    ).length;
    return {
      id: s.id,
      name: sectionStyle(s.slug).short,
      total: rows.length,
      correct,
      wrong,
      seconds: rows.reduce((n, q) => n + q.timeMs / 1000, 0),
      score: correct * correctMark + wrong * wrongMark,
    };
  });
  const correct = Number(attempt.correct_count ?? 0);
  const wrong = Number(attempt.wrong_count ?? 0);
  const skipped = Number(attempt.unattempted_count ?? 0);
  const weakest = [...sections].sort(
    (a, b) => a.score / (a.total || 1) - b.score / (b.total || 1),
  )[0];
  const cutoff = selectedCollege ? getCutoff("snap", selectedCollege) : null;
  const gap = cutoff ? Number(attempt.score ?? 0) - cutoff.cutoff : null;
  const wrongest = sections.length ? [...sections].sort((a, b) => b.wrong - a.wrong)[0] : null;
  const whatIf = whatIfSkipWrong(Number(attempt.score ?? 0), wrong, wrongMark);
  const sinks = timeSinks(
    items.map((q) => ({
      number: q.number,
      seconds: q.timeMs / 1000,
      outcome:
        q.selectedIndex === null
          ? ("skipped" as const)
          : q.selectedIndex === q.correct_index
            ? ("correct" as const)
            : ("wrong" as const),
    })),
    3,
  );
  const standingResult = await supabase.rpc("attempt_standing", {
    p_attempt_id: attemptId,
  });
  const standing = (standingResult.data as Standing | null) ?? null;
  const accuracyPct =
    correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : 0;
  const shareText = wrong
    ? `${content.test_name}: ${Number(attempt.score ?? 0)}/${attempt.total_questions}. Skipping my slow wrong answers was worth +${Number(whatIf.delta.toFixed(2))} marks. Free SNAP mock: testking-one.vercel.app`
    : `${content.test_name}: ${Number(attempt.score ?? 0)}/${attempt.total_questions} at ${accuracyPct}% accuracy. Free SNAP mock: testking-one.vercel.app`;
  return (
    <div className="wrap page">
      {unsaved === "1" && (
        <p className="notice error" role="alert" style={{ marginBottom: 24 }}>
          Some changes reached the server after time expired. Only answers saved
          before the deadline were scored.
        </p>
      )}
      <div className="page-head">
        <div>
          <h1>{content.test_name}: your result</h1>
          <p>
            Submitted{" "}
            {new Date(attempt.submitted_at ?? attempt.started_at).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Kolkata",
            })}
            . Every mark, and the working behind it.
          </p>
        </div>
        <div className="row">
          <a className="btn btn-pen" href="#solutions">
            Review solutions
          </a>
          <Link className="btn btn-ghost" href={"/tests/" + content.test_slug}>
            Retake
          </Link>
        </div>
      </div>
      <div className="res-grid">
        <ScoreCard
          score={Number(attempt.score ?? 0)}
          correct={correct}
          wrong={wrong}
          skipped={skipped}
          sections={sections}
          correctMark={correctMark}
        />
        <section className="sheet result-insights" aria-label="Result insights">
          <div className="insight">
            <h3>Start with the mistakes.</h3>
            <p className="figure">{wrong} to understand</p>
            <p>
              Read the reasoning for each incorrect answer. Then retry those
              questions in your mistake notebook.
            </p>
            <Link className="btn btn-quiet btn-sm space-top" href="/notebook">
              Open notebook
            </Link>
          </div>
          <div className="insight">
            <h3>
              {skipped
                ? "The guessing maths, on your paper"
                : "You saw the whole paper."}
            </h3>
            {skipped ? (
              <>
                <p className="figure">
                  {signed(skipped * expectedMark(3, correctMark, wrongMark))}{" "}
                  expected marks
                </p>
                <p>
                  You left {skipped} questions. If you could rule out one of
                  four options on each, their expected value would be{" "}
                  {signed(skipped * expectedMark(3, correctMark, wrongMark))}{" "}
                  marks. That is an average, not a guaranteed result.
                </p>
              </>
            ) : (
              <p>
                You answered every question. Review the incorrect ones for a
                concept or reading error before attempting more.
              </p>
            )}
          </div>
          {weakest && (
            <div className="insight">
              <h3>Your next revision priority</h3>
              <p className="figure">{weakest.name}</p>
              <p>
                Your lowest share of available marks was here. Review its
                solutions before your next full mock.
              </p>
            </div>
          )}
          <div className="insight">
            <h3>What if you had skipped your wrong answers?</h3>
            <p className="figure">{signed(whatIf.delta)} marks</p>
            <p>
              {wrong
                ? `You lost marks to ${wrong} wrong answer${wrong === 1 ? "" : "s"}. Leaving them blank would have scored ${signed(whatIf.score)} instead of ${Number(attempt.score ?? 0)} — a gain of ${signed(whatIf.delta)}.`
                : "No penalty marks. Your accuracy is already doing the work."}
            </p>
          </div>
          <div className="insight">
            <h3>Where you stand</h3>
            {standing?.ranked ? (
              <>
                <p className="figure">Rank #{standing.rank} of {standing.n}</p>
                <p>Each student’s latest submission counts. Equal scores share a rank.</p>
                <p>A percentile estimate is {standing.percentile ?? 0}.</p>
                <form method="get" style={{ marginTop: 10 }}>
                  {unsaved === "1" && <input type="hidden" name="unsaved" value="1" />}
                  <label
                    htmlFor="college-select"
                    className="muted small"
                    style={{ display: "block", marginBottom: 6 }}
                  >
                    See rank against a college:
                  </label>
                  <select
                    id="college-select"
                    className="btn btn-quiet btn-sm"
                    name="college"
                    defaultValue={selectedCollege ?? ""}
                  >
                    <option value="">Any college</option>
                    {getAllColleges("snap").map((c) => (
                      <option key={c.college} value={c.college}>
                        {c.college}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="btn btn-quiet btn-sm">Compare</button>
                </form>
                {cutoff && gap !== null && wrongest ? (
                  <>
                    <div style={{ marginTop: 8 }}>
                      <p className="figure">
                        {gap >= 0 ? "+" + gap : gap} marks vs {cutoff.college} cutoff ({cutoff.cutoff})
                      </p>
                      <p className="muted small" style={{ marginTop: 4 }}>
                        Your percentile estimate:{" "}
                        {standing?.percentile ?? "—"}%
                      </p>
                      <p className="muted small" style={{ marginTop: 2 }}>
                        {cutoff.college} cutoff percentile range:{cutoff.percentile_low}-
                        {cutoff.percentile_high}%
                      </p>
                      {gap >= 0 ? (
                        <p className="muted small" style={{ marginTop: 4 }}>
                          You're above the {cutoff.college} cutoff.
                        </p>
                      ) : (
                        <>
                          <p className="muted small" style={{ marginTop: 4 }}>
                            Short by {Math.abs(gap)} marks for {cutoff.college}.
                          </p>
                          <p className="muted small" style={{ marginTop: 2 }}>
                            Biggest gap: {wrongest.name} ({wrongest.wrong} wrong).
                          </p>
                        </>
                      )}
                    </div>
                  </>
                ) : null}
                <Link className="inline-link" href={"/leaderboard/" + attempt.test_id}>View this mock’s leaderboard</Link>
              </>
            ) : (
              <p>This attempt is not ranked. Only your latest genuine submission on a standard mock appears on its leaderboard.</p>
            )}
          </div>
        </section>
        <ShareResult text={shareText} />
      </div>
      <section className="block" aria-labelledby="clock-title">
        <h2 id="clock-title">Where the clock went</h2>
        <p className="lead">
          Time per section, marks per minute and the questions that took longest.
          Target time is the section clock split across its questions.
        </p>
        <div className="table-wrap">
          <table className="data stack">
            <thead>
              <tr>
                <th scope="col">Section</th>
                <th scope="col" className="r">Time</th>
                <th scope="col" className="r">Marks/min</th>
                <th scope="col" className="r">Avg sec/Q</th>
                <th scope="col" className="r">Target</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => {
                const perQuestion = s.total ? s.seconds / s.total : 0;
                return (
                  <tr key={s.id}>
                    <td data-label="Section">{s.name}</td>
                    <td className="r" data-label="Time">
                      {s.seconds ? formatDuration(s.seconds) : "—"}
                    </td>
                    <td className="r" data-label="Marks/min">
                      {s.seconds ? marksPerMinute(s.score, s.seconds).toFixed(2) : "—"}
                    </td>
                    <td className="r" data-label="Avg sec/Q">
                      {perQuestion ? Math.round(perQuestion) + "s" : "—"}
                    </td>
                    <td className="r" data-label="Target">{Math.round(target)}s</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="time-strip" aria-label="Seconds spent on each question">
          {items.map((q) => (
            <span
              key={q.number}
              className={
                "tq " +
                (q.selectedIndex === null
                  ? "left"
                  : q.selectedIndex === q.correct_index
                    ? "right"
                    : "wrong") +
                (q.slow ? " slow" : "")
              }
              title={`Q${q.number} · ${formatDuration(q.timeMs / 1000)} · ${q.sectionName}`}
            >
              {q.number}
            </span>
          ))}
        </div>
        {sinks.length > 0 && (
          <div className="sink-list">
            <h3>Time sinks</h3>
            <ol>
              {sinks.map((s) => (
                <li key={s.number}>
                  <a href="#solutions" className="inline-link">
                    Question {s.number}
                  </a>{" "}
                  took {formatDuration(s.seconds)} and ended{" "}
                  {s.outcome === "skipped" ? "unattempted" : s.outcome}.
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
      <ResultReview items={items} />
      <section className="block" aria-labelledby="topic-title">
        <h2 id="topic-title">Your topic breakdown</h2>
        <p className="lead">
          Correct, wrong and left by topic — your revision priority list.
        </p>
        <div className="table-wrap">
          <table className="data stack">
            <thead>
              <tr>
                <th scope="col">Topic</th>
                <th scope="col" className="r">Q</th>
                <th scope="col" className="r">Right</th>
                <th scope="col" className="r">Wrong</th>
                <th scope="col" className="r">Left</th>
              </tr>
            </thead>
            <tbody>
              {topicStats.map((t) => (
                <tr key={t.topic}>
                  <td data-label="Topic">{t.topic}</td>
                  <td className="r" data-label="Q">{t.total}</td>
                  <td className="r" data-label="Right">{t.right}</td>
                  <td className="r" data-label="Wrong">{t.wrong}</td>
                  <td className="r" data-label="Left">{t.left}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="nudge">
        <div>
          <b>One good review beats another rushed mock.</b>
          <p className="muted small">
            Come back to your dashboard when you’re ready for the next paper.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard">
          Your dashboard
        </Link>
      </div>
    </div>
  );
}
