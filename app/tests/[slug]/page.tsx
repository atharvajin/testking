import { examMockPath } from "@/lib/public-routes";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  getExamById,
  getLatestAttempt,
  getSections,
  getTestBySlug,
} from "@/lib/queries";
import { marking } from "@/lib/exam";
import { startAttempt } from "@/lib/actions";
import StartTestForm from "@/components/StartTestForm";
import GuestClaim from "@/components/GuestClaim";
import { GUEST_MOCK_SLUG, isGuest } from "@/lib/guest-access";
import { createClient, getUser } from "@/lib/supabase/server";
import {xatEdition} from "@/lib/exam-profiles";


export default async function TestIntroPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const test = await getTestBySlug(slug);
  if (!test || test.status !== "live") notFound();
  const { data: { user } } = await getUser();
  if (isGuest(user)) {
    const { data: trial, error } = user ? await (await createClient()).rpc("guest_trial_attempt") : { data: null, error: null };
    if (error) throw new Error("Could not check your guest mock. Please try again.");
    if (slug !== GUEST_MOCK_SLUG || trial?.status === "submitted" || (trial && trial.test_slug !== GUEST_MOCK_SLUG)) {
      return <GuestClaim attemptId={trial?.status === "submitted" ? trial.id : undefined} next={`/tests/${slug}`} />;
    }
  }
  if (test.kind === "personalized") {
    const attempt = await getLatestAttempt(test.id);
    redirect(attempt?.status === "in_progress" ? `/exam/take/${attempt.id}` : "/personalized-mock/create");
  }
  const [sections, attempt, exam] = await Promise.all([
    getSections(test.id),
    getLatestAttempt(test.id),
    getExamById(test.exam_id),
  ]);
  if (!exam || exam.status !== "live") notFound();
  const edition=xatEdition(test.exam_year??2027)!;
  const fullXat=test.kind==="full"||test.kind==="pyq";
  const gkOnly=exam.slug==="xat"&&sections.length>0&&sections.every(section=>section.slug==="general-knowledge");
  const rules = exam.slug === "xat" ? [
    `${test.total_questions} questions in ${test.duration_minutes} minutes. XAT questions have five options.`,
    fullXat ? `Part 1 lasts ${edition.part1Minutes} minutes: VALR, Decision Making and Quant/DI. The final ${edition.finalMinutes}-minute practice period then opens for GK. You cannot return to Part 1. ${edition.practiceNote}` : "This is focused XAT practice using the duration shown above.",
    "Correct answers earn +1. Wrong Part 1 answers cost 0.25 marks. GK has no negative marking and is reported separately in full papers.",
    fullXat ? `The ${edition.year} full-paper pattern permits ${edition.freeSkips} unanswered Part 1 questions before a 0.10 penalty per additional unanswered question.` : "There is no unanswered-question penalty in this short practice paper.",
    "Select an option, then use Save & next or Mark for review & next to confirm it. Only saved answers count. The clock continues offline; responses must reach the server before their part closes.",
  ] : [
    "The test has " +
      test.total_questions +
      " questions in " +
      sections.length +
      " sections: " +
      sections.map((s) => s.name + " (" + s.question_count + ")").join(", ") +
      ".",
    "You have " +
      test.duration_minutes +
      " minutes in total. There is no section timer. Switch sections whenever you like.",
    "A right answer earns " +
      exam.correct_mark +
      " mark. A wrong answer costs " +
      Math.abs(exam.wrong_mark) +
      " marks. A question you leave earns nothing.",
    "Choose an option, then use Save & next to confirm it. Red selections are unsaved changes; only saved responses are scored. Your device keeps a recovery copy if your connection drops.",
    "Questions marked for review with an answer chosen are still scored.",
    "The clock keeps running if you close the tab. Come back to resume your saved answers and remaining time.",
    "You can submit when you are ready. At zero, only answers saved before the deadline count.",
  ];
  return (
    <div className="wrap page">
      <Link className="small" href={examMockPath(exam.slug)}>
        {exam.name} mocks
      </Link>
      <div className="page-head space-top">
        <div>
          <h1>{test.name}</h1>
          <p>
            {test.total_questions} questions, {test.duration_minutes} minutes.
            Read the rules once, then make the time count.
          </p>
        </div>
      </div>
      <div className="instructions-grid">
        <section className="sheet pad">
          <h2 className="section-title">Before you start</h2>
          <ol className="rules">
            {rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
          <div className="stats-summary">
            <div>
              <span>Questions</span>
              <strong>{test.total_questions}</strong>
            </div>
            <div>
              <span>Time</span>
              <strong>{test.duration_minutes} min</strong>
            </div>
            <div>
              <span>Marking</span>
              <strong>
                {marking(Number(exam.correct_mark), gkOnly ? 0 : Number(exam.wrong_mark))}
              </strong>
            </div>
            <div>
              <span>Sections</span>
              <strong>{sections.length}</strong>
            </div>
          </div>
        </section>
        <section className="sheet pad">
          <h2 className="section-title">The question palette</h2>
          <p className="muted small">Each number shows the question’s state.</p>
          {isGuest(user) && <p className="notice">Mock 1 is your guest trial. Create a free account after submitting to see your result and unlock the other mocks.</p>}
          <div className="legend">
            {[
              ["", "Not visited yet"],
              ["st-na", "Visited, not answered"],
              ["st-a", "Answered"],
              ["st-m", "Marked for review, no answer"],
              ["st-am", "Answered and marked: still scored"],
            ].map(([cls, label]) => (
              <span key={label}>
                <span className={"pq sm " + cls} aria-hidden="true">
                  7
                </span>
                {label}
              </span>
            ))}
          </div>
          {attempt?.status === "in_progress" ? (
            <>
              <p className="notice">
                You already have an attempt in progress. The original timer
                still applies.
              </p>
              <Link
                className="btn btn-pen space-top"
                href={"/exam/take/" + attempt.id}
              >
                Resume test
              </Link>
            </>
          ) : (
            <StartTestForm
              guest={!user}
              action={startAttempt.bind(null, test.id)}
            />
          )}
          {attempt?.status === "submitted" && (
            <p className="muted small space-top">
              A retake creates a fresh attempt.{" "}
              <Link href={"/results/" + attempt.id}>View your last result</Link>
              .
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
