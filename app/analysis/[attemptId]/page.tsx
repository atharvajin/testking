import {hasFullCredit,reviewOutcome} from "@/lib/question-media";
import { mockScoreMaximum, xatSkipWrongScenario } from "@/lib/analytics";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import type { AnswerRow, AttemptContent } from "@/lib/types";
import { UUID } from "@/lib/exam";
import { isGuest } from "@/lib/guest-access";
import { sectionStyle, expectedMark, signed } from "@/lib/presentation";
import { formatDuration, marksPerMinute, targetSeconds, timeSinks, whatIfSkipWrong } from "@/lib/analytics";
import { StatCards } from "@/components/boardui/StatCards";

export const metadata = { title: "Test Analysis - ILoveMocks" };

export default async function AnalysisPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  if (!UUID.test(attemptId)) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await getUser();
  if (!user) redirect("/login");
  if (isGuest(user)) redirect(`/results/${attemptId}`);
  const { data: attempt, error } = await supabase
    .from("attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error("Could not load your attempt.");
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
    throw new Error("Could not load your attempt data.");
  const content = contentResult.data as AttemptContent;
  const answers = new Map(
    (answerResult.data as AnswerRow[]).map((a) => [a.question_id, a]),
  );
  const correctMark = Number(attempt.correct_mark);
  const wrongMark = Number(attempt.wrong_mark);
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
  const items = content.sections.flatMap((s) =>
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
          correct: hasFullCredit(q.stem) || row?.selected_index === q.correct_index,
          skipped: !hasFullCredit(q.stem) && (row?.selected_index ?? null) === null,
        };
      }),
  );
  // Topic breakdown
  const topicMap = new Map<string, {
    topic: string; total: number; right: number; wrong: number; left: number;
    timeMs: number;
  }>();
  for (const q of items.filter(q=>!hasFullCredit(q.stem))) {
    const topic = q.topic ?? "General";
    const cur = topicMap.get(topic) || {
      topic, total: 0, right: 0, wrong: 0, left: 0, timeMs: 0,
    };
    cur.total++;
    cur.timeMs += q.timeMs;
    if (reviewOutcome(q) === "skipped") cur.left++;
    else if (reviewOutcome(q) === "correct") cur.right++;
    else cur.wrong++;
    topicMap.set(topic, cur);
  }
  const topicStats = [...topicMap.values()].map((t) => ({
    ...t,
    accuracy: t.total ? Math.round((t.right / t.total) * 100) : 0,
    avgSec: t.total ? t.timeMs / t.total / 1000 : 0,
  })).sort((a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong);
  // Difficulty breakdown
  const difficultyMap = new Map<string, {
    difficulty: string; total: number; right: number; wrong: number; left: number;
  }>();
  for (const q of items.filter(q=>!hasFullCredit(q.stem))) {
    const diff = q.difficulty ?? "medium";
    const cur = difficultyMap.get(diff) || {
      difficulty: diff, total: 0, right: 0, wrong: 0, left: 0,
    };
    cur.total++;
    if (reviewOutcome(q) === "skipped") cur.left++;
    else if (reviewOutcome(q) === "correct") cur.right++;
    else cur.wrong++;
    difficultyMap.set(diff, cur);
  }
  const difficultyStats = [...difficultyMap.values()].map((d) => ({
    ...d,
    accuracy: d.total ? Math.round((d.right / d.total) * 100) : 0,
  }));
  // Section breakdown
  const sections = content.sections.map((s) => {
    const rows = items.filter((q) => q.sectionName === s.name);
    const correct = rows.filter((q) => reviewOutcome(q) === "correct").length;
    const wrong = rows.filter((q) => reviewOutcome(q) === "wrong").length;
    const skipped = rows.filter((q) => reviewOutcome(q) === "skipped").length;
    const timeMs = rows.reduce((n, q) => n + q.timeMs, 0);
    const score = correct * correctMark + wrong * (content.exam_rules && s.slug === "general-knowledge" ? 0 : wrongMark);
    return {
      id: s.id,
      name: sectionStyle(s.slug).short,
      slug: s.slug,
      total: rows.length,
      correct,
      wrong,
      skipped,
      score,
      seconds: timeMs,
      accuracy: rows.length ? Math.round((correct / rows.length) * 100) : 0,
      avgSec: rows.length ? timeMs / rows.length / 1000 : 0,
      marksPerMinute: timeMs > 0 ? (score / (timeMs / 1000 / 60)).toFixed(2) : "—",
      target: Math.round(target),
    };
  });
  const correct = Number(attempt.correct_count ?? 0);
  const wrong = Number(attempt.wrong_count ?? 0);
  const skipped = Number(attempt.unattempted_count ?? 0);
  const totalScore = Number(attempt.score ?? 0);
  const totalQuestions = Number(attempt.total_questions ?? 60);
  const accuracy = correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : 0;
  const whatIf = content.exam_rules && attempt.score_breakdown ? xatSkipWrongScenario(totalScore,attempt.score_breakdown.main_wrong,attempt.score_breakdown.main_skipped,content.exam_rules.free_skips,content.exam_rules.skip_penalty) : whatIfSkipWrong(totalScore, wrong, wrongMark);
  const sinks = timeSinks(
    items.filter(q=>!hasFullCredit(q.stem)).map((q) => ({
      number: q.number,
      seconds: q.timeMs / 1000,
      outcome: reviewOutcome(q) === "skipped"
        ? ("skipped" as const)
        : reviewOutcome(q) === "correct"
          ? ("correct" as const)
          : ("wrong" as const),
    })),
    5,
  );
  const totalTimeMs = items.reduce((n, q) => n + q.timeMs, 0);
  return (
    <div className="wrap page studio-analysis">
      {items.some(q=>hasFullCredit(q.stem))&&<p className="notice">Cancelled questions receive full credit. Their marks are included in the score; topic and difficulty analysis exclude them.</p>}
      <div className="page-head">
        <div>
          <Link href="/dashboard">Dashboard</Link>
          <h1 className="space-top">Test analysis</h1>
          <p className="muted">
            Deep dive into your {content.test_name} attempt — topic-wise,
            difficulty-wise and time-wise breakdown.
          </p>
        </div>
        <Link className="btn btn-ghost" href={"/results/" + attemptId}>
          Back to result
        </Link>
      </div>

      <section className="block" aria-labelledby="overview-title">
        <div className="section-head">
          <h2 id="overview-title">Attempt overview</h2>
        </div>
        <StatCards label="Attempt figures" stats={[
          { label: "Score", value: `${totalScore} / ${mockScoreMaximum(attempt)}` },
          { label: "Accuracy", value: `${accuracy}%` },
          { label: "Recorded time", value: formatDuration(totalTimeMs / 1000) },
          { label: "Average per question", value: (totalQuestions ? Math.round(totalTimeMs / 1000 / totalQuestions * 10) / 10 : 0) + "s" },
          { label: "Wrong answers", value: wrong },
          { label: "Skipped", value: skipped },
        ]}/>
        <div className="analysis-outcomes" aria-label={`${correct} correct, ${wrong} wrong, ${skipped} unattempted`}>
          <div className="analysis-outcome-track" aria-hidden="true">
            <span className="outcome-correct" style={{flex:correct}}/>
            <span className="outcome-wrong" style={{flex:wrong}}/>
            <span className="outcome-skipped" style={{flex:skipped}}/>
          </div>
          <ul><li><i className="outcome-correct" aria-hidden="true"/>{correct} correct</li><li><i className="outcome-wrong" aria-hidden="true"/>{wrong} wrong</li><li><i className="outcome-skipped" aria-hidden="true"/>{skipped} unattempted</li></ul>
        </div>
        <div className="cta-row" style={{ marginTop: 20 }}>
          <p className="figure">{signed(whatIf.score)} marks</p>
          <p className="muted small">
            {wrong
              ? `Skipping your ${wrong} wrong answer${wrong === 1 ? "" : "s"} would have gained ${signed(whatIf.delta)} marks.`
              : "No penalty marks — your accuracy is already doing the work."}
          </p>
        </div>
      </section>

      <section className="block" aria-labelledby="topic-breakdown-title">
        <div className="section-head">
          <h2 id="topic-breakdown-title">Topic-wise breakdown</h2>
          <p className="lead">
            Your correct/wrong/left split by topic. Topics with lowest accuracy
            are your revision priorities.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data stack">
            <thead>
              <tr>
                <th scope="col">Topic</th>
                <th scope="col" className="r">Q</th>
                <th scope="col" className="r">Right</th>
                <th scope="col" className="r">Wrong</th>
                <th scope="col" className="r">Left</th>
                <th scope="col" className="r">Accuracy</th>
                <th scope="col" className="r">Avg sec/Q</th>
              </tr>
            </thead>
            <tbody>
              {topicStats.map((t) => (
                <tr key={t.topic}>
                  <td data-label="Topic">{t.topic}</td>
                  <td data-label="Questions" className="r">{t.total}</td>
                  <td data-label="Correct" className="r">{t.right}</td>
                  <td data-label="Wrong" className="r">{t.wrong}</td>
                  <td data-label="Skipped" className="r">{t.left}</td>
                  <td data-label="Accuracy" className="r">{t.accuracy}%</td>
                  <td data-label="Avg sec/Q" className="r">{Math.round(t.avgSec)}s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block" aria-labelledby="difficulty-breakdown-title">
        <div className="section-head">
          <h2 id="difficulty-breakdown-title">Difficulty-wise breakdown</h2>
          <p className="lead">
            How you performed across easy, medium, hard and extreme questions.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data stack">
            <thead>
              <tr>
                <th scope="col">Difficulty</th>
                <th scope="col" className="r">Q</th>
                <th scope="col" className="r">Right</th>
                <th scope="col" className="r">Wrong</th>
                <th scope="col" className="r">Left</th>
                <th scope="col" className="r">Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {["easy", "medium", "hard", "extreme"].map((d) => {
                const stat = difficultyStats.find((s) => s.difficulty === d);
                if (!stat) return null;
                return (
                  <tr key={d}>
                    <td data-label="Difficulty">{d.charAt(0).toUpperCase() + d.slice(1)}</td>
                    <td data-label="Questions" className="r">{stat.total}</td>
                    <td data-label="Correct" className="r">{stat.right}</td>
                    <td data-label="Wrong" className="r">{stat.wrong}</td>
                    <td data-label="Skipped" className="r">{stat.left}</td>
                    <td data-label="Accuracy" className="r">{stat.accuracy}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block" aria-labelledby="section-breakdown-title">
        <div className="section-head">
          <h2 id="section-breakdown-title">Section-wise breakdown</h2>
          <p className="lead">
            Time and marks per section — where you banked time and where you
            lost it.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data stack">
            <thead>
              <tr>
                <th scope="col">Section</th>
                <th scope="col" className="r">Time</th>
                <th scope="col" className="r">Marks/min</th>
                <th scope="col" className="r">Avg sec/Q</th>
                <th scope="col" className="r">Target</th>
                <th scope="col" className="r">Accuracy</th>
                <th scope="col" className="r">Score</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => (
                <tr key={s.id}>
                  <td data-label="Section">{s.name}</td>
                  <td data-label="Time" className="r">{s.seconds ? formatDuration(s.seconds) : "—"}</td>
                  <td data-label="Marks/min" className="r">{s.marksPerMinute}</td>
                  <td data-label="Avg sec/Q" className="r">{Math.round(s.avgSec)}s</td>
                  <td data-label="Target" className="r">{s.target}s</td>
                  <td data-label="Accuracy" className="r">{s.accuracy}%</td>
                  <td data-label="Score" className="r">{s.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block" aria-labelledby="time-sinks-title">
        <div className="section-head">
          <h2 id="time-sinks-title">Time sinks</h2>
          <p className="lead">
            The questions that took the longest — review these to improve your
            speed.
          </p>
        </div>
        {sinks.length > 0 ? (
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th scope="col">Q</th>
                  <th scope="col" className="r">Time</th>
                  <th scope="col" className="r">Section</th>
                  <th scope="col">Outcome</th>
                </tr>
              </thead>
              <tbody>
                {sinks.map((s) => (
                  <tr key={s.number}>
                    <td data-label="Q">{s.number}</td>
                    <td data-label="Time" className="r">{formatDuration(s.seconds)}</td>
                    <td data-label="Section">{items.find((i) => i.number === s.number)?.sectionName || "—"}</td>
                    <td data-label="Outcome" className="r">{s.outcome === "skipped" ? "Unattempted" : s.outcome.charAt(0).toUpperCase() + s.outcome.slice(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <h3>No time sinks</h3>
            <p>You moved through the paper at a steady pace.</p>
          </div>
        )}
      </section>

      <section className="block" aria-labelledby="revision-title">
        <div className="section-head">
          <h2 id="revision-title">Revision priority</h2>
          <p className="lead">
            Topics to revisit before your next mock — sorted by lowest accuracy
            and most wrong answers.
          </p>
        </div>
        <div className="revision-list">
          {topicStats.slice(0, 5).map((t, i) => (
            <div key={t.topic} className="revision-item">
              <div className="revision-header">
                <span className="rank">#{i + 1}</span>
                <span className="topic-name">{t.topic}</span>
                <span className="accuracy">{t.accuracy}% accuracy</span>
              </div>
              <div className="revision-stats">
                <span>{t.right} right</span>
                <span>{t.wrong} wrong</span>
                <span>{t.left} left</span>
                <span>{Math.round(t.avgSec)}s avg</span>
              </div>
              <div className="revision-note">
                {t.wrong > 0 ? `Review ${t.wrong} wrong answer${t.wrong === 1 ? "" : "s"}` : "No wrong answers"}{t.left > 0 ? `, ${t.left} left` : ""}.
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
