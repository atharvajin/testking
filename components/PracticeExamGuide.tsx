import Link from "next/link";
import StructuredData from "@/components/StructuredData";
import { guideStructuredData } from "@/lib/structured-data";
import { PRACTICE_EXAMS, type PracticeExam } from "@/lib/practice-exams";

export function practiceGuide(path: string) {
  for (const exam of PRACTICE_EXAMS) {
    for (const kind of ["exam-pattern", "syllabus"] as const) {
      if (path === `/${exam.slug}-${kind}`) return { exam, kind, title: `${exam.name} ${exam.year} ${kind === "syllabus" ? "syllabus checklist" : "exam pattern"}` };
    }
  }
  return null;
}

export default function PracticeExamGuide({ exam, kind, title }: { exam: PracticeExam; kind: "exam-pattern" | "syllabus"; title: string }) {
  const path = `/${exam.slug}-${kind}`;
  return <article className="wrap page" style={{ maxWidth: 900 }}>
    <StructuredData data={guideStructuredData(path, title, exam.notice)} />
    <nav aria-label="Breadcrumb"><ol className="guide-breadcrumbs"><li><Link href="/">Home</Link></li><li><Link href="/guides">Exam guides</Link></li><li aria-current="page">{title}</li></ol></nav>
    <h1>{title}</h1><p className="lead">{exam.notice}</p>
    <p>Published by iLoveMocks · Checked {exam.reviewed}. <Link href="/about">How we maintain our content</Link>.</p>
    {kind === "exam-pattern" ? <>
      <section className="block"><h2>Paper structure</h2><div className="table-wrap"><table className="data"><caption>{exam.year} practice blueprint</caption><thead><tr><th scope="col">Section</th><th scope="col">Questions</th></tr></thead><tbody>{exam.sections.map(section => <tr key={section.slug}><th scope="row">{section.name}</th><td>{section.count}</td></tr>)}</tbody><tfoot><tr><th scope="row">Total</th><td>{exam.sections.reduce((total, section) => total + section.count, 0)}</td></tr></tfoot></table></div></section>
      <section className="block"><h2>Timing and marking</h2><ul><li>{exam.minutes} minutes shared across the paper; no sectional timer.</li><li>Correct: +{exam.correct}. Incorrect: {exam.wrong}. Unanswered: 0.</li><li>Select an answer, then press Save & next or Mark for review & next to save it.</li><li>Sectionals and daily sprints use the shorter duration shown on their instruction page.</li></ul></section>
      <section className="block"><h2>Past papers and practice sets</h2><p>Choose the paper year before starting a PYQ. Original mocks are practice material, not official questions. A full paper must match its edition’s section counts and timing. Availability depends on verified papers and answer keys.</p></section>
    </> : <><p>This is a preparation checklist, not an exhaustive official syllabus.</p>{exam.sections.map(section => <section className="block" key={section.slug}><h2>{section.name}</h2><ul>{section.topics.map(topic => <li key={topic}>{topic}</li>)}</ul></section>)}</>}
    <section className="block"><h2>Official source</h2><p><a href={exam.sourceUrl} target="_blank" rel="noreferrer">Read the official pattern document</a>. Check <a href={exam.officialUrl} target="_blank" rel="noreferrer">the exam authority’s website</a> for changes, eligibility and admit-card instructions. iLoveMocks is independent and is not affiliated with the exam authority.</p></section>
    <section className="block"><h2>Continue preparing</h2><ul><li><Link href={`/${exam.slug}-mock-test`}>Browse {exam.name} practice papers</Link></li><li><Link href={`/${exam.slug}-${kind === "syllabus" ? "exam-pattern" : "syllabus"}`}>{kind === "syllabus" ? "Understand the exam pattern" : "Use the syllabus checklist"}</Link></li><li><Link href={`/calendar?exams=${exam.calendarId}`}>Follow {exam.name} dates</Link></li><li><Link href="/planner">Schedule your study sessions</Link></li></ul></section>
  </article>;
}
