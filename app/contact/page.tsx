import Link from "next/link";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata("/contact", "Contact iLoveMocks", "Get help with your account, report a question or request a privacy correction from iLoveMocks support.");
export default function ContactPage() {
  return <article className="wrap legal-page">
    <h1>Contact iLoveMocks</h1>
    <p className="lead">Account help, content corrections and privacy requests.</p>
    <p>Email <a href="mailto:support@ilovemocks.in">support@ilovemocks.in</a>.</p>
    <h2>Report a question or guide</h2>
    <p>Include the exam and paper name, question number or page URL, what seems incorrect and the source or reasoning for your correction.</p>
    <h2>Get account help</h2>
    <p>Contact us from your account email and describe the problem. You can include a screenshot with private information hidden. Never send passwords, verification codes or access tokens.</p>
    <h2>Privacy and security</h2>
    <p>For access, correction or deletion requests, write from your account email. Ownership must be verified before we act. Report security concerns privately without sharing other students' data.</p>
    <p>See our <Link href="/about">About page</Link>, <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of use</Link>.</p>
  </article>;
}
