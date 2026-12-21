import Link from "next/link";
import StructuredData from "@/components/StructuredData";
import { guideStructuredData } from "@/lib/structured-data";
import { notFound } from "next/navigation";
import ExamSeries from "@/app/exams/[slug]/page";
import { getExams } from "@/lib/queries";
import { getGuide } from "@/lib/guides";
import { GUIDE_PATHS, examMockPath } from "@/lib/public-routes";
import { publicMetadata, PRIVATE_METADATA } from "@/lib/seo";
import PracticeExamGuide, { practiceGuide } from "@/components/PracticeExamGuide";
import { practiceExam } from "@/lib/practice-exams";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{publicSlug:string}>; searchParams: Promise<{type?:string;q?:string}> };
const searchCopy: Partial<Record<string, { title: string; description: string }>> = {
  "/snap-mock-test": {
    title: "Free SNAP 2026 Mock Test: Full-Length Practice",
    description: "Try a free SNAP 2026 mock with 60 questions in 60 minutes, including Ethics, Morality and Values. Create a free account to review your score and answers.",
  },
  "/snap-exam-pattern": {
    title: "SNAP 2026 Exam Pattern: Sections and Marking",
    description: "See the four SNAP 2026 sections, including Ethics, Morality and Values. Check question counts, the 60-minute time limit and the marking scheme.",
  },
  "/snap-syllabus": {
    title: "SNAP 2026 Syllabus: Section-by-Section Checklist",
    description: "Plan your SNAP 2026 practice with a topic checklist for English, Reasoning, Quantitative Ability, Data Interpretation and Sufficiency, and Ethics.",
  },
  "/xat-mock-test": {
    title: "XAT 2027 Mock Tests and Exam Format",
    description: "Check available XAT practice papers and review the 2027 format, including Decision Making, the two timed parts and separate General Knowledge scoring.",
  },
  "/xat-exam-pattern": {
    title: "XAT 2027 Exam Pattern: Timing and Marking",
    description: "See how XAT 2027 splits time across two parts, how the unanswered-question penalty works and how General Knowledge is scored.",
  },
  "/xat-syllabus": {
    title: "XAT 2027 Syllabus: Section-by-Section Checklist",
    description: "Plan XAT 2027 preparation with a topic checklist for Verbal Ability and Logical Reasoning, Decision Making, Quant and Data Interpretation, and General Knowledge.",
  },
};

function guideFor(path:string) { const entry=Object.entries(GUIDE_PATHS).find(([,url])=>url===path);return entry?getGuide(entry[0]):null; }
export async function generateMetadata({params}:Props) {
  const {publicSlug}=await params;const path=`/${publicSlug}`,guide=guideFor(path);
  const practice = practiceGuide(path);
  if (practice) return publicMetadata(path, practice.title, practice.exam.notice);
  const copy = searchCopy[path];
  if (guide) return publicMetadata(path, copy?.title ?? guide.title, copy?.description ?? guide.description);
  const exam=(await getExams()).find(exam=>examMockPath(exam.slug)===path);
  if(!exam)notFound();
  const profile = practiceExam(exam.slug);
  return {
    ...publicMetadata(path, copy?.title ?? (profile ? `${exam.name} Mock Tests: Full-Length, Sectional and Daily Practice` : `${exam.name} mock tests`), copy?.description ?? (profile ? `Explore ${exam.name} practice papers with format and difficulty filters, explanations and timed results. Uses the ${profile.year} practice pattern; check the official notice for updates.` : exam.tagline ?? `Explore the ${exam.name} mock test series.`)),
    ...(exam.status !== "live" ? PRIVATE_METADATA : {}),
  };
}
export default async function PublicPage({params,searchParams}:Props) {
  const {publicSlug}=await params;const path=`/${publicSlug}`,guide=guideFor(path);
  const practice = practiceGuide(path);
  if (practice) return <PracticeExamGuide {...practice}/>;
  if (guide) {
    const title = /\b20\d{2}\b/.test(guide.title) ? guide.title : `${guide.title} 2026`;
    return <article className="wrap page" style={{maxWidth:900}}>
      <StructuredData data={guideStructuredData(path, title, guide.description)}/>
      <nav aria-label="Breadcrumb"><ol className="guide-breadcrumbs"><li><Link href="/">Home</Link></li><li><Link href="/guides">Exam guides</Link></li><li aria-current="page">{title}</li></ol></nav>
      <h1>{title}</h1>
      <p className="lead">{guide.slug==="syllabus"?"Use this preparation checklist to plan practice for the four SNAP sections. It is not an official exhaustive syllabus.":guide.intro}</p>
      <p>Published by iLoveMocks. <Link href="/about">About our content</Link>.</p>
      {guide.blocks.map(block=><section className="block" key={block.h}><h2>{block.h}</h2><ul>{block.items.filter(item=>!item.includes("sectional cut-off")).map(item=><li key={item}>{item}</li>)}</ul></section>)}
      <section className="block"><h2>Check the official information</h2><p>Content checked {guide.examSlug === "xat" ? "11" : "10"} December 2026. Patterns and schedules can change. Confirm the current details on the <a href={guide.examSlug === "xat" ? "https://xatonline.in/" : "https://www.snaptest.org/snap-exam-syllabus"} target="_blank" rel="noreferrer">official {guide.examSlug === "xat" ? "XAT" : "SNAP"} website</a>. iLoveMocks is not affiliated with {guide.examSlug === "xat" ? "XLRI, XAMI or the XAT examination authority" : "Symbiosis International (Deemed University) or SNAP"}.</p></section>
      <section className="block"><h2>Continue your preparation</h2><ul>
        <li><Link href={guide.examSlug === "xat" ? "/xat-mock-test" : "/snap-mock-test"}>Practise {guide.examSlug === "xat" ? "XAT" : "SNAP"} mock tests</Link></li>
        <li><Link href={guide.examSlug === "xat" ? (guide.slug === "xat-pattern" ? GUIDE_PATHS["xat-syllabus"] : GUIDE_PATHS["xat-pattern"]) : guide.slug==="pattern"?GUIDE_PATHS.syllabus:GUIDE_PATHS.pattern}>{guide.examSlug === "xat" ? (guide.slug === "xat-pattern" ? "XAT syllabus and preparation checklist" : "XAT exam pattern and marking") : guide.slug==="pattern"?"Plan practice with the SNAP syllabus checklist":"Understand the SNAP exam pattern and marking"}</Link></li>
        <li><Link href="/guides">Explore exam preparation guides</Link></li>
      </ul></section>
    </article>;
  }
  const exam=(await getExams()).find(exam=>examMockPath(exam.slug)===path);
  if(!exam)notFound();
  return ExamSeries({params:Promise.resolve({slug:exam.slug}),searchParams});
}
