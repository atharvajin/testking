import Link from "next/link";
import { guides } from "@/lib/guides";
import { GUIDE_PATHS, examMockPath } from "@/lib/public-routes";
import { publicMetadata } from "@/lib/seo";
import { PRACTICE_EXAMS } from "@/lib/practice-exams";
export const metadata = publicMetadata("/guides", "Indian Exam Preparation Guides", "Explore SNAP, XAT, CMAT, MAH MBA CET and SSC GD practice patterns, marking rules and section-by-section preparation checklists.");
export default function GuidesPage() {
  return <div className="wrap page"><h1>Exam preparation guides</h1><p>Understand the paper before planning your practice. Each guide identifies its pattern year and official source; always confirm updates with the exam authority.</p><div className="exam-grid">{Object.entries(GUIDE_PATHS).map(([key,path])=>{const guide=guides.find(guide=>guide.slug===key)!;return <article className="sheet pad" key={key}><h2><Link href={path}>{guide.title}</Link></h2><p>{guide.description}</p></article>;})}{PRACTICE_EXAMS.map(exam=><article className="sheet pad" key={exam.slug}><h2>{exam.name} {exam.year}</h2><p>{exam.notice}</p><p><Link href={`/${exam.slug}-exam-pattern`}>Pattern and marking</Link> · <Link href={`/${exam.slug}-syllabus`}>Syllabus checklist</Link></p><Link href={examMockPath(exam.slug)}>Browse {exam.name} practice papers</Link></article>)}</div><p className="space-top"><Link href="/exams">Choose your exam and find a mock</Link></p></div>;
}
