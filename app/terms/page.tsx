import { publicMetadata } from "@/lib/seo";
import Link from "next/link";

export const metadata = publicMetadata("/terms", "Terms of use", "Terms for using iLoveMocks exam practice, accounts, question material and results.");

export default function TermsPage() {
  return <article className="wrap legal-page">
    <Link href="/register">Back to create an account</Link>
    <h1>Terms of use</h1>
    <p>Last updated: 10 December 2026. These terms describe how you may use ILoveMocks, an independent exam-practice website. Contact <a href="mailto:support@ilovemocks.in">support@ilovemocks.in</a> with questions.</p>
    <h2>Practice, not an official exam</h2>
    <p>Mocks, explanations, rankings and calendar entries are preparation tools. ILoveMocks is not an exam authority and does not guarantee exam scores, admission, employment or selection. Confirm application deadlines, eligibility, notices and results with the relevant official authority.</p>
    <h2>Your account</h2>
    <p>Provide an email you control, keep your password private and use your own account. You are responsible for the activity you authorize. If you think someone has accessed your account, change your password and contact support. If you are under 18, ask your parent or guardian before creating an account or using optional analytics.</p>
    <h2>Guest practice and saved results</h2>
    <p>You may try Mock 1 as a guest. An account is required to view and keep the result and access other mocks. Exam time continues during a connection interruption. Device drafts and save retries help recovery, but a disconnected or cleared browser may lose unsaved work. Follow the instructions shown for each paper.</p>
    <h2>Fair and permitted use</h2>
    <p>Use the website for your personal learning. Do not bypass access controls, manipulate attempts or rankings, access another student's information, overload the service, upload malicious material or redistribute content you do not have permission to share. Report a suspected vulnerability privately rather than testing against other students' accounts.</p>
    <h2>Questions, explanations and reports</h2>
    <p>Content may contain errors. AI-assisted explanations may also be inaccurate; check the reasoning and report questionable material. Submit only information you are entitled to share, and avoid including passwords, sensitive personal information or someone else's private data in reports. Rights in third-party questions and trademarks remain with their owners.</p>
    <h2>Availability and account restrictions</h2>
    <p>Features and papers may change, and maintenance or provider outages may interrupt access. Administrators may restrict accounts that misuse the website or threaten its security. Contact support if you believe a restriction is mistaken. Nothing here removes rights or protections that applicable law gives you.</p>
    <h2>Privacy and account requests</h2>
    <p>Our <Link href="/privacy">Privacy Policy</Link> explains account data, results, optional analytics and service providers. You can request access, correction or deletion by contacting support from your account email; ownership must be verified before we act.</p>
    <h2>Changes and contact</h2>
    <p>We will update this page's date when these terms change. Review the current terms before creating an account or continuing to use changed features. For account help, content concerns, security reports or privacy requests, email <a href="mailto:support@ilovemocks.in">support@ilovemocks.in</a>.</p>
  </article>;
}
