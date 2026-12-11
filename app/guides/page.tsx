import Link from "next/link";
import { guides } from "@/lib/guides";
import { GUIDE_PATHS } from "@/lib/public-routes";
import { publicMetadata } from "@/lib/seo";
export const metadata = publicMetadata("/guides", "SNAP and XAT Preparation Guides", "Compare the SNAP 2026 and XAT 2027 exam patterns, check marking rules and plan your practice with section-by-section syllabus guides.");
export default function GuidesPage() {
  return <div className="wrap page"><h1>Exam preparation guides</h1><p>Understand the paper before planning your practice. These guides cover SNAP 2026 and XAT 2027; always confirm updates with the exam authority.</p><div className="exam-grid">{Object.entries(GUIDE_PATHS).map(([key,path])=>{const guide=guides.find(guide=>guide.slug===key)!;return <article className="sheet pad" key={key}><h2><Link href={path}>{guide.title}</Link></h2><p>{guide.description}</p></article>;})}</div><p className="space-top"><Link href="/exams">Choose your exam and find a mock</Link></p></div>;
}
