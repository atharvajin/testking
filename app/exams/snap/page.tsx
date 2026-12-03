import { notFound } from "next/navigation";
import {
  getExam,
  getSections,
  getTestsForExam,
  getAttemptsForUser,
} from "@/lib/queries";
import { ExamPattern } from "@/components/ExamPattern";
import TestTable from "@/components/TestTable";
import Link from "next/link";

// Cache SNAP series page for 1 hour (static at build time, revalidate hourly)
export const dynamic = "force-static";
export const revalidate = 3600;

export const metadata = { title: "SNAP mock tests" };

export default async function SnapSeriesPage() {
  const exam = await getExam("snap");
  if (!exam) notFound();
  const [tests, attempts] = await Promise.all([
    getTestsForExam(exam.id),
    getAttemptsForUser(),
  ]);
  const first = tests.find((t) => t.status === "live");
  const sections = first ? await getSections(first.id) : [];
  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Mocks and practice papers</h1>
          <p>
            Full mocks follow our SNAP practice pattern: {exam.total_questions}{" "}
            questions across {sections.length} sections in{" "}
            {exam.duration_minutes} minutes. Find your next paper here.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard">
          Your dashboard
        </Link>
      </div>
      <TestTable tests={tests} attempts={attempts} />
      <section className="block">
        <h2>The section blueprint</h2>
        <p className="lead">
          One clock for the whole paper. Choose your section order and move
          between questions freely.
        </p>
        <ExamPattern sections={sections} />
      </section>
      <div className="nudge">
        <div>
          <b>Make the next mock count.</b>
          <p className="muted small">
            Read the marking rules and plan your section order before you start.
          </p>
        </div>
        <Link className="btn btn-ghost" href="/incorrect-questions">
          Review incorrect questions
        </Link>
      </div>
    </div>
  );
}
