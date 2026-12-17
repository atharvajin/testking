import {hasFullCredit,reviewOutcome} from "@/lib/question-media";
import { mockScoreMaximum, xatSkipWrongScenario } from "@/lib/analytics";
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
import { getAllColleges } from "@/lib/colleges";
import ScoreCard from "@/components/ScoreCard";
import ResultReview from "@/components/ResultReview";
import ShareResult from "@/components/ShareResult";
import { CollegeCompare } from "@/components/CollegeCompare";
import GuestClaim from "@/components/GuestClaim";
import { isGuest } from "@/lib/guest-access";
import { getAttemptRace } from "@/lib/race-data";
import RaceReplay from "@/components/RaceReplay";
import type { ReviewItem } from "@/components/ResultReview";
import type { Standing } from "@/lib/types";

export default async function ResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ unsaved?: string }>;
}) {
  const { attemptId } = await params;
  if (!UUID.test(attemptId)) notFound();
  const { unsaved } = await searchParams;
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
  const [contentResult, answerResult, race, standingResult] = await Promise.all([
    supabase.rpc("get_exam_content", { p_attempt_id: attemptId }),
    supabase
      .from("attempt_answers")
      .select("question_id,selected_index,marked,visited,time_ms")
      .eq("attempt_id", attemptId),
    getAttemptRace(attemptId),
    supabase.rpc("attempt_standing", { p_attempt_id: attemptId }),
  ]);
  if (contentResult.error || answerResult.error || !contentResult.data)
    throw new Error("Could not load your question review.");
  const content = contentResult.data as AttemptContent;
  const questionTimings = new Map(race?.questionTimes.map(t => [t.questionId,t]) ?? []);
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
          averageTimeMs: questionTimings.get(q.id)?.averageMs ?? null,
          timingSamples: questionTimings.get(q.id)?.samples ?? 0,
          slow: timeMs > 0 && timeMs / 1000 > target * 1.5,
        };
      }),
  );
  const topicMap = new Map<string, { topic: string; total: number; right: number; wrong: number; left: number }>();
  for (const q of items.filter(q=>!hasFullCredit(q.stem))) {
    const topic = q.topic ?? "General";
    const cur = topicMap.get(topic) || { topic, total: 0, right: 0, wrong: 0, left: 0 };
    cur.total++;
    if (reviewOutcome(q) === "skipped") cur.left++;
    else if (reviewOutcome(q) === "correct") cur.right++;
    else cur.wrong++;
    topicMap.set(topic, cur);
  }
  const topicStats = [...topicMap.values()].sort((a, b) => b.wrong - a.wrong || b.left - a.left);
  const correctMark = Number(attempt.correct_mark);
  const wrongMark = Number(attempt.wrong_mark);
  const sections = content.sections.map((s) => {
    const rows = items.filter((q) => q.sectionName === s.name);
    const correct = rows.filter(
      (q) => reviewOutcome(q) === "correct",
    ).length;
    const wrong = rows.filter(
      (q) => reviewOutcome(q) === "wrong",
    ).length;
    return {
      id: s.id,
      name: content.exam_rules && s.slug === "general-knowledge" ? "GK (separate)" : sectionStyle(s.slug).short,
      total: rows.length,
      correct,
      wrong,
      seconds: rows.reduce((n, q) => n + q.timeMs / 1000, 0),
      score: correct * correctMark + wrong * (content.exam_rules && s.slug === "general-knowledge" ? 0 : wrongMark),
    };
  });
  const correct = Number(attempt.correct_count ?? 0);
  const wrong = Number(attempt.wrong_count ?? 0);
  const skipped = Number(attempt.unattempted_count ?? 0);
  const weakest = [...sections].sort(
    (a, b) => a.score / (a.total || 1) - b.score / (b.total || 1),
  )[0];
  const wrongest = sections.length ? [...sections].sort((a, b) => b.wrong - a.wrong)[0] : null;

  const score = attempt.score ?? null;
  const whatIf = content.exam_rules && attempt.score_breakdown ? xatSkipWrongScenario(Number(attempt.score??0),attempt.score_breakdown.main_wrong,attempt.score_breakdown.main_skipped,content.exam_rules.free_skips,content.exam_rules.skip_penalty) : whatIfSkipWrong(Number(attempt.score ?? 0), wrong, wrongMark);
  const sinks = timeSinks(
    items.filter(q=>!hasFullCredit(q.stem)).map((q) => ({
      number: q.number,
      seconds: q.timeMs / 1000,
      outcome:
        reviewOutcome(q) === "skipped"
          ? ("skipped" as const)
          : reviewOutcome(q) === "correct"
            ? ("correct" as const)
            : ("wrong" as const),
    })),
    3,
  );
  const standing = (standingResult.data as Standing | null) ?? null;
  const accuracyPct =
    correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : 0;
  const timeUsedSeconds = items.reduce((n, q) => n + q.timeMs / 1000, 0);
  const timeUsedPct = durationSeconds
    ? Math.min(100, Math.round((timeUsedSeconds / durationSeconds) * 100))
    : 0;
  const shareText = wrong
    ? `${content.test_name}: ${Number(attempt.score ?? 0)}/${mockScoreMaximum(attempt)}. Skipping my slow wrong answers was worth +${Number(whatIf.delta.toFixed(2))} marks. Practise with ILoveMocks.`
    : `${content.test_name}: ${Number(attempt.score ?? 0)}/${mockScoreMaximum(attempt)} at ${accuracyPct}% accuracy. Practise with ILoveMocks.`;
  return (
    <div className="wrap page res-page">
      {items.some(q=>hasFullCredit(q.stem))&&<p className="notice">Cancelled questions receive full credit, including unanswered responses. Their marks are included in the score; topic weaknesses exclude them.</p>}
      {unsaved === "1" && (
        <p className="notice error" role="alert" style={{ marginBottom: 24 }}>
          Some changes reached the server after time expired. Only answers saved
          before the deadline were scored.
        </p>
      )}

      <header className="res-head">
        <div>
          <Link className="res-back" href="/dashboard">
            ← Dashboard
          </Link>
          <h1>{content.test_name}</h1>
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
          </p>
        </div>
        <div className="res-head-actions">
          <a className="btn btn-pen" href="#solutions">
            Review solutions
          </a>
          <Link className="btn btn-ghost" href={"/tests/" + content.test_slug}>
            Retake
          </Link>
        </div>
      </header>

      {content.exam_rules && attempt.score_breakdown && <p className="notice">{content.exam_rules.part1_seconds===0 ? <>XAT {content.exam_rules.year}: GK score {attempt.score_breakdown.gk_score} / {attempt.score_breakdown.gk_total}. No negative marking or unanswered-question penalty.</> : <>XAT {content.exam_rules.year}: Part 1 score {attempt.score} / {mockScoreMaximum(attempt)}.{attempt.score_breakdown.gk_total>0 && <> GK: {attempt.score_breakdown.gk_score} / {attempt.score_breakdown.gk_total}, reported separately.</>} Unanswered-question penalty: {attempt.score_breakdown.skip_penalty} marks.</>}</p>}
      <div className="res-summary">
        <ScoreCard
          score={Number(attempt.score ?? 0)}
          maxScore={mockScoreMaximum(attempt)}
          correct={correct}
          wrong={wrong}
          skipped={skipped}
          sections={sections}
          correctMark={correctMark}
        />

        <aside className="res-side">
          <div className="res-kpis">
            <div className="res-kpi">
              <span>Rank</span>
              <b>{standing?.ranked ? "#" + standing.rank : "—"}</b>
              <small>{standing?.ranked ? "of " + standing.n : "not ranked"}</small>
            </div>
            <div className="res-kpi">
              <span>Percentile</span>
              <b>{standing?.ranked ? (standing.percentile ?? 0) : "—"}</b>
              <small>estimate</small>
            </div>
            <div className="res-kpi">
              <span>Accuracy</span>
              <b>{accuracyPct}%</b>
              <small>{correct} of {correct + wrong}</small>
            </div>
            <div className="res-kpi">
              <span>Time used</span>
              <b>{Math.round(timeUsedSeconds / 60)}m</b>
              <small>{timeUsedPct}% of the clock</small>
            </div>
          </div>

          {/^SNAP(?:\s|$)/i.test(content.exam_name) && Number(attempt.total_questions)===60 && <div className="res-college">
            <CollegeCompare
              colleges={getAllColleges("snap")}
              score={score}
              wrongest={wrongest}
              attemptId={attemptId}
              testId={attempt.test_id}
              unsaved={unsaved}
            />
          </div>}

          <ShareResult text={shareText} />
        </aside>
      </div>

      <section className="res-insights" aria-labelledby="insights-title">
        <div className="res-section-head">
          <h2 id="insights-title">What the numbers say</h2>
          <p>Four things worth acting on before your next mock.</p>
        </div>
        <div className="res-insight-grid">
          <article className="res-insight">
            <span className="res-insight-tag">Mistakes</span>
            <p className="figure">{wrong} to understand</p>
            <p>Read the reasoning for each incorrect answer, then retry them in your mistake notebook.</p>
            <Link className="inline-link" href="/notebook">Open notebook</Link>
          </article>
          {content.exam_rules ? <article className="res-insight"><span className="res-insight-tag">XAT marking</span><p className="figure">{content.exam_rules.free_skips < 500 ? `${content.exam_rules.free_skips} free skips` : "Focused practice"}</p><p>Wrong GK answers have no penalty. Full-paper unanswered penalties apply only to Part 1, using this paper's pattern year.</p></article> : <>
          <article className="res-insight">
            <span className="res-insight-tag">Guessing</span>
            <p className="figure">
              {skipped ? signed(skipped * expectedMark(3, correctMark, wrongMark)) + " marks" : "Full paper"}
            </p>
            <p>
              {skipped
                ? `You left ${skipped} questions. If you could rule out one of four options on each, their expected value would be ${signed(skipped * expectedMark(3, correctMark, wrongMark))} marks. That is an average, not a guarantee.`
                : "You answered every question. Review the incorrect ones for a concept or reading error before attempting more."}
            </p>
          </article></>}

          <article className="res-insight">
            <span className="res-insight-tag">What if</span>
            <p className="figure">{signed(whatIf.delta)} marks</p>
            <p>
              {wrong
                ? `Leaving your ${wrong} wrong answer${wrong === 1 ? "" : "s"} blank would have scored ${signed(whatIf.score)} instead of ${Number(attempt.score ?? 0)}.`
                : "No penalty marks. Your accuracy is already doing the work."}
            </p>
          </article>
          <article className="res-insight">
            <span className="res-insight-tag">Revision priority</span>
            <p className="figure">{weakest ? weakest.name : "—"}</p>
            <p>Your lowest share of available marks. Review its solutions before the next full mock.</p>
          </article>
        </div>
      </section>

      <RaceReplay race={race} />
      <section className="block" aria-labelledby="clock-title">
        <div className="res-section-head">
          <h2 id="clock-title">Where the clock went</h2>
          <p>Time per section, marks per minute and the questions that took longest.</p>
        </div>
        <div className="res-section-cards">
          {sections.map((s) => {
            const perQuestion = s.total ? s.seconds / s.total : 0;
            const pct = (n: number) =>
              s.total ? Math.round((n / s.total) * 100) : 0;
            return (
              <article key={s.id} className="res-sec-card">
                <header>
                  <b>{s.name}</b>
                  <span>{s.seconds ? formatDuration(s.seconds) : "—"}</span>
                </header>
                <div className="res-sec-bar" aria-hidden="true">
                  <i className="ok" style={{ width: pct(s.correct) + "%" }} />
                  <i className="bad" style={{ width: pct(s.wrong) + "%" }} />
                  <i
                    className="left"
                    style={{ width: pct(s.total - s.correct - s.wrong) + "%" }}
                  />
                </div>
                <dl>
                  <div><dt>Right</dt><dd>{s.correct}</dd></div>
                  <div><dt>Wrong</dt><dd>{s.wrong}</dd></div>
                  <div><dt>Left</dt><dd>{s.total - s.correct - s.wrong}</dd></div>
                  <div><dt>Avg sec/Q</dt><dd>{perQuestion ? Math.round(perQuestion) : "—"}</dd></div>
                  <div><dt>Marks/min</dt><dd>{s.seconds ? marksPerMinute(s.score, s.seconds).toFixed(2) : "—"}</dd></div>
                  <div><dt>Target</dt><dd>{Math.round(target)}s</dd></div>
                </dl>
              </article>
            );
          })}
        </div>
        <div className="time-strip" aria-label="Seconds spent on each question">
          {items.map((q) => (
            <span
              key={q.number}
              className={
                "tq " +
                (reviewOutcome(q) === "skipped"
                  ? "left"
                  : reviewOutcome(q) === "correct"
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
        <div className="res-section-head">
          <h2 id="topic-title">Topic breakdown</h2>
          <p>Correct, wrong and left by topic — your revision priority list.</p>
        </div>
        <div className="res-topics">
          {topicStats.map((t) => (
            <article key={t.topic} className="res-topic">
              <div className="res-topic-head">
                <b>{t.topic}</b>
                <span>{t.right}/{t.total} right · {t.left} left</span>
              </div>
              <div className="res-topic-bar" aria-hidden="true">
                <i className="ok" style={{ width: (t.right / t.total) * 100 + "%" }} />
                <i className="bad" style={{ width: (t.wrong / t.total) * 100 + "%" }} />
                <i className="left" style={{ width: (t.left / t.total) * 100 + "%" }} />
              </div>
            </article>
          ))}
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
