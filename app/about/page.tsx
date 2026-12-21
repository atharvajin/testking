import Link from "next/link";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata("/about", "About iLoveMocks", "Learn how iLoveMocks supports exam practice, maintains its content and handles corrections.");
export default function AboutPage() {
  return <article className="wrap legal-page">
    <h1>About iLoveMocks</h1>
    <p className="lead">Independent practice for students preparing for Indian competitive exams.</p>
    <h2>What we help you practise</h2>
    <p>iLoveMocks brings mock papers, sectional practice, previous year papers, results and a mistake notebook together. Available exams and papers are listed in the <Link href="/exams">mock catalogue</Link>. Practice scores are learning aids and do not predict admission or selection.</p>
    <h2>How to use our content</h2>
    <p>Administrators add question banks and assemble practice papers. Imports check question text, the exam’s required four or five options, answer keys, section structure and marking rules. These checks verify the format, not the academic correctness of every answer. Our original CMAT, MAH MBA CET and SSC GD starter collections have been reviewed with AI-assisted editorial checks and independent calculations for numerical and logic questions; they are not official papers or certified by an exam authority. Original full-length, sectional and daily sets use separate questions. Difficulty labels are editorial estimates, which may change with student performance. Report a suspected error through <Link href="/contact">Contact support</Link>. Guide pages link to official information so you can check current rules.</p>
    <p>Content can contain mistakes. Check explanations against the reasoning and official sources. AI-assisted explanations, where requested, can also be wrong.</p>
    <h2>Corrections and questions</h2>
    <p>If a question, answer key or guide seems incorrect, <Link href="/contact">contact support</Link> with the paper name, question number or guide URL and a brief explanation. Never send your password or another student's personal information.</p>
    <h2>Independent of exam authorities</h2>
    <p>iLoveMocks is not affiliated with Symbiosis International (Deemed University), SNAP, any college, government body or exam authority. Exam names and trademarks belong to their respective owners. Confirm eligibility, dates, patterns and results with the official authority.</p>
    <p>Read our <Link href="/guides">exam preparation guides</Link>, <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of use</Link> before using the service.</p>
  </article>;
}
