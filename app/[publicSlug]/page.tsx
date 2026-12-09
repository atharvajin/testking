import Link from "next/link";
import StructuredData from "@/components/StructuredData";
import { guideStructuredData } from "@/lib/structured-data";
import { notFound } from "next/navigation";
import ExamSeries from "@/app/exams/[slug]/page";
import { getExams } from "@/lib/queries";
import { getGuide } from "@/lib/guides";
import { GUIDE_PATHS, examMockPath } from "@/lib/public-routes";
import { publicMetadata, PRIVATE_METADATA } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{publicSlug:string}>; searchParams: Promise<{type?:string;q?:string}> };
function guideFor(path:string) { const entry=Object.entries(GUIDE_PATHS).find(([,url])=>url===path);return entry?getGuide(entry[0]):null; }
export async function generateMetadata({params}:Props) {
  const {publicSlug}=await params;const path=`/${publicSlug}`,guide=guideFor(path);
  if(guide)return publicMetadata(path,guide.title.includes("2026")?guide.title:`${guide.title} 2026`,guide.description);
  const exam=(await getExams()).find(exam=>examMockPath(exam.slug)===path);
  if(!exam)notFound();
  return {...publicMetadata(path,`${exam.name} mock tests`,exam.tagline??`Practise ${exam.name} full-length mocks, sectional tests and daily questions.`),...(exam.status!=="live"?PRIVATE_METADATA:{})};
}
export default async function PublicPage({params,searchParams}:Props) {
  const {publicSlug}=await params;const path=`/${publicSlug}`,guide=guideFor(path);
  if (guide) {
    const title = guide.title.includes("2026") ? guide.title : `${guide.title} 2026`;
    return <article className="wrap page" style={{maxWidth:900}}>
      <StructuredData data={guideStructuredData(path, title, guide.description)}/>
      <nav aria-label="Breadcrumb"><ol className="guide-breadcrumbs"><li><Link href="/">Home</Link></li><li><Link href="/guides">Exam guides</Link></li><li aria-current="page">{title}</li></ol></nav>
      <h1>{title}</h1>
      <p className="lead">{guide.slug==="syllabus"?"Use this preparation checklist to plan practice for the four SNAP sections. It is not an official exhaustive syllabus.":guide.intro}</p>
      <p>Published by iLoveMocks. <Link href="/about">About our content</Link>.</p>
      {guide.blocks.map(block=><section className="block" key={block.h}><h2>{block.h}</h2><ul>{block.items.filter(item=>!item.includes("sectional cut-off")).map(item=><li key={item}>{item}</li>)}</ul></section>)}
      <section className="block"><h2>Check the official information</h2><p>Content checked 10 December 2026. Patterns and schedules can change. Confirm the current details on the <a href="https://www.snaptest.org/snap-exam-syllabus" target="_blank" rel="noreferrer">official SNAP website</a>. iLoveMocks is not affiliated with Symbiosis International (Deemed University) or SNAP.</p></section>
      <section className="block"><h2>Continue your preparation</h2><ul>
        <li><Link href="/snap-mock-test">Practise SNAP mock tests</Link></li>
        <li><Link href={guide.slug==="pattern"?GUIDE_PATHS.syllabus:GUIDE_PATHS.pattern}>{guide.slug==="pattern"?"Plan practice with the SNAP syllabus checklist":"Understand the SNAP exam pattern and marking"}</Link></li>
        <li><Link href="/guides">Explore exam preparation guides</Link></li>
      </ul></section>
    </article>;
  }
  const exam=(await getExams()).find(exam=>examMockPath(exam.slug)===path);
  if(!exam)notFound();
  return ExamSeries({params:Promise.resolve({slug:exam.slug}),searchParams});
}
