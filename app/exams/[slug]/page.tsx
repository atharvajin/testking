import Link from "next/link";
import { notFound } from "next/navigation";
import { getExam, getSections, getTestsForExam, getAttemptsForUser } from "@/lib/queries";

// Public catalog data is cached; attempts stay private and live.
export const dynamic = "force-dynamic";
import { ExamPattern } from "@/components/ExamPattern";
import TestTable from "@/components/TestTable";
import { practiceExam } from "@/lib/practice-exams";
import { collectionDescription, publishedExamCollections } from "@/lib/exam-collections";
export default async function ExamSeries({
  params, searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ type?: string; q?: string }>;
}) {
  const { slug } = await params;
  const [exam, filters] = await Promise.all([getExam(slug), searchParams]);
  if (!exam) notFound();
  const profile = practiceExam(exam.slug);
  const kind = typeof filters.type === "string" ? filters.type : "all";
  const search = typeof filters.q === "string" ? filters.q.slice(0,120) : "";
  const tests = await getTestsForExam(exam.id);
  const collection = publishedExamCollections([exam], tests)[0];
  // Private progress must never hold up the public paper list or enter its cache.
  const progress = exam.status === "live" ? getAttemptsForUser(tests.map(test=>test.id)).catch(() => null) : undefined;
  const first = tests.find(t=>t.status==="live"&&t.kind==="full"&&t.total_questions===exam.total_questions)
    ?? tests.find(t=>t.status==="live"&&t.kind==="full");
  const sections = first ? await getSections(first.id) : [];
  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <Link className="small" href="/exams">
            All exams
          </Link>
          <h1 className="space-top">{exam.name} mock tests</h1>
          <p>{exam.tagline}</p>
          {collection && <p>{collectionDescription(collection)} · {collection.questions} questions available</p>}
        </div>
        <span
          className={"status " + (exam.status === "live" ? "live" : "soon")}
        >
          {exam.status === "live" ? "Live · free" : "Coming soon"}
        </span>
      </div>
      {exam.slug === "snap" && <nav className="cta-row" aria-label="SNAP preparation guides"><Link href="/snap-exam-pattern">Exam pattern</Link><Link href="/snap-syllabus">Syllabus</Link></nav>}
      {profile && <p>Original practice papers have separate questions across full-length mocks, sectionals and daily sets. {collection?.pyq ? "Verified previous-year papers are listed separately under PYQs." : "Verified PYQs are not available for this exam yet; the practice sets are original questions."} <Link href={`/calendar?exams=${profile.calendarId}`}>Follow {profile.name} dates</Link> · <Link href="/planner">Plan your practice</Link>.</p>}
      {profile && <section className="block"><nav className="cta-row" aria-label={`${profile.name} preparation guides`}><Link href={`/${profile.slug}-exam-pattern`}>Exam pattern</Link><Link href={`/${profile.slug}-syllabus`}>Syllabus checklist</Link><Link href="/calendar">Exam dates</Link></nav><h2>Know the paper before you practise</h2><p>{profile.notice}</p><p>Difficulty labels are editorial estimates of the paper’s question mix, and may change as we review student performance.</p><p>Checked {profile.reviewed}. <a href={profile.sourceUrl} target="_blank" rel="noreferrer">Official pattern source</a>.</p></section>}
      {exam.slug === "xat" && <section className="block"><nav className="cta-row" aria-label="XAT preparation guides"><Link href="/xat-exam-pattern">XAT exam pattern</Link><Link href="/xat-syllabus">XAT syllabus</Link></nav><h2>Prepare for both XAT parts</h2><p>95 questions with five options each. Part 1: 170 minutes for VALR (26), Decision Making (21) and Quant/DI (28). Part 2: 10 minutes for GK (20).</p><p>The 2027 pattern permits 12 unanswered Part 1 questions before a 0.10 penalty per additional unanswered question. GK has no negative marking and is reported separately.</p></section>}
      {exam.status === "live" ? (
        <TestTable key={kind+":"+search} tests={tests} progress={progress} initialKind={kind} initialSearch={search}/>
      ) : (
        <div className="empty">
          <h2>This series is on its way.</h2>
          <p>
            We’re preparing the papers. Explore the available mocks while you
            wait.
          </p>
          <Link className="btn btn-pen" href="/exams">
            Explore available mocks
          </Link>
        </div>
      )}
      {sections.length > 0 && (
        <section className="block">
          <h2>The section blueprint</h2>
          <p className="lead">
            {first?.total_questions} questions, {first?.duration_minutes} minutes.
          </p>
          <ExamPattern sections={sections} />
        </section>
      )}
    </div>
  );
}
