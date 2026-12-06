import Link from "next/link";
import { notFound } from "next/navigation";
import { getExam, getSections, getTestsForExam, getAttemptsForUser } from "@/lib/queries";

// Cache exam series page for 1 hour (ISR)
export const dynamic = "force-dynamic";
import { ExamPattern } from "@/components/ExamPattern";
import TestTable from "@/components/TestTable";
export default async function ExamSeries({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const exam = await getExam(slug);
  if (!exam) notFound();
  const tests = await getTestsForExam(exam.id);
  const attempts=await getAttemptsForUser();
  const first = tests.find((t) => t.status === "live");
  const sections = first ? await getSections(first.id) : [];
  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <Link className="small" href="/exams">
            All exams
          </Link>
          <h1 className="space-top">{exam.name}</h1>
          <p>{exam.tagline}</p>
        </div>
        <span
          className={"status " + (exam.status === "live" ? "live" : "soon")}
        >
          {exam.status === "live" ? "Live · free" : "Coming soon"}
        </span>
      </div>
      {exam.status === "live" ? (
        <TestTable tests={tests} attempts={attempts} />
      ) : (
        <div className="empty">
          <h3>This series is on its way.</h3>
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
            {exam.total_questions} questions, {exam.duration_minutes} minutes.
          </p>
          <ExamPattern sections={sections} />
        </section>
      )}
    </div>
  );
}
