import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page-access";
import manifest from "@/data/upcoming-exams/manifest.json";
import sources from "@/data/upcoming-exams/pyq-sources.json";
import { PRACTICE_EXAMS } from "@/lib/practice-exams";
import { MOCK_TYPES } from "@/lib/mock-types";

export const metadata = { title: "Exam starter library — iLoveMocks" };
export default async function PracticeLibrary() {
  await requireAdminPage("/admin/practice-library");
  return <div className="wrap page">
    <nav className="cta-row" aria-label="Admin navigation"><Link href="/admin">Admin dashboard</Link><Link href="/admin/question-banks">Question banks</Link></nav>
    <h1>Exam starter library</h1><p className="lead">Review the questions, then upload approved CSVs through Question banks.</p>
    <p className="notice">Drafts for review: {manifest.banks.length} banks with {manifest.unique_questions} separate questions. Full-length, sectional and daily sets use different questions. Easy, Medium and Hard labels are provisional editorial estimates based on each paper’s question mix. Subject review and calibration against student performance are pending.</p>
    {PRACTICE_EXAMS.map(exam => <section className="block" key={exam.slug}>
      <h2>{exam.name} {exam.year}</h2><p>{exam.notice}</p>
      <div className="table-wrap"><table className="data"><thead><tr><th scope="col">Bank</th><th scope="col">Format</th><th scope="col">Difficulty</th><th scope="col">Questions</th><th scope="col">Minutes</th><th scope="col">Review file</th></tr></thead><tbody>{manifest.banks.filter(bank => bank.exam_slug === exam.slug).map(bank => <tr key={bank.id}><th scope="row">{bank.id.replace(exam.slug+"-", "").replaceAll("-", " ")}</th><td>{MOCK_TYPES.find(type => type.value === bank.mock_type)?.label}</td><td>{bank.difficulty[0].toUpperCase()+bank.difficulty.slice(1)}</td><td>{bank.question_count}</td><td>{bank.duration_minutes}</td><td><a href={`/api/admin/practice-library/${bank.id}`} download>Download CSV</a></td></tr>)}</tbody></table></div>
    </section>)}
    <section className="block"><h2>Authentic PYQ coverage</h2><p>{sources.policy}</p>{sources.exams.map(exam=><section className="block" key={exam.slug}><h3>{exam.name}</h3><p><a href={exam.official_archive} target="_blank" rel="noreferrer">Official archive / notice board</a></p><div className="table-wrap"><table className="data"><thead><tr><th scope="col">Year</th><th scope="col">Status</th><th scope="col">Required before import</th></tr></thead><tbody>{exam.years.map(year=><tr key={year.year}><th scope="row">{year.year}</th><td>{year.status}</td><td>{year.blocker}</td></tr>)}</tbody></table></div></section>)}</section>
    <p>Source review: {sources.reviewed_on}. No draft or PYQ source in this library is automatically published.</p>
  </div>;
}
