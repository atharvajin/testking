import Link from "next/link";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return <article className="wrap legal-page">
    <h1>Your privacy at ILoveMocks</h1>
    <p>Last updated: 8 December 2026. For service rules, see our <Link href="/terms">Terms of use</Link>.</p>
    <h2>Your account and practice</h2>
    <p>We use your name, email address, account identifier, mock answers, timing and results to provide sign-in, saved practice, rankings and progress analysis. Google sign-in shares the account information you authorize. We do not need your address, identity documents or payment details for free practice.</p>
    <p>Your display name and mock score may appear on mock leaderboards. Avoid using sensitive personal information as your display name. Security logs record account activity and technical request information to help prevent abuse.</p>
    <h2>Optional analytics</h2>
    <p>With your permission, PostHog collects clicks and scroll depth on public practice pages. Session recording is disabled. Authentication, administration, exam sessions and result pages are excluded from this optional tracking. We respect browser Do Not Track and Global Privacy Control signals.</p>
    <p>You can change your choice in <Link href="/analytics-preferences">analytics preferences</Link>. Declining analytics does not prevent practice.</p>
    <h2>Storage and service providers</h2>
    <p>Supabase provides accounts and database storage; Vercel hosts the website. Cloudflare Turnstile helps prevent automated abuse during authentication. PostHog provides optional analytics. These services process data in their configured regions, which may be outside India.</p>
    <p>When you request an AI explanation, the question and its answer material are sent to Google's Gemini service to generate that explanation. The explanation request does not include your account email or password.</p>
    <p>Your browser keeps your theme and analytics preference. Active exam drafts may be saved on your device so you can recover after a connection interruption. Avoid using a shared browser for private practice, and sign out when finished.</p>
    <h2>Access, correction and deletion</h2>
    <p>To request a copy, correction or deletion of your personal information, contact <a href="mailto:manishlingesan@gmail.com">manishlingesan@gmail.com</a> using your account email. We verify ownership before acting. Account data is kept to provide saved practice until you request deletion; limited records may need to be retained for security or legal reasons. Backup copies may remain until their normal expiry.</p>
    <h2>Students under 18</h2>
    <p>If you are under 18, ask your parent or guardian before creating an account or enabling optional analytics. A parent or guardian can contact us about their child's information. Please do not submit sensitive personal information in questions or error reports.</p>
    <h2>Security reports</h2>
    <p>Report suspected vulnerabilities privately to the same contact. Do not include passwords, access tokens or other students' data.</p>
  </article>;
}
