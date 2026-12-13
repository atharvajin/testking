import { publicMetadata } from "@/lib/seo";
import Link from "next/link";

export const metadata = publicMetadata("/privacy", "Privacy Policy", "How iLoveMocks handles account information, practice results, optional analytics and privacy requests.");

export default function PrivacyPage() {
  return <article className="wrap legal-page">
    <h1>Your privacy at ILoveMocks</h1>
    <p>Last updated: 14 December 2026. For service rules, see our <Link href="/terms">Terms of use</Link>.</p>
    <h2>Your account and practice</h2>
    <p>We use your name, email address, account identifier, mock answers, timing and results to provide sign-in, saved practice, rankings and progress analysis. Google sign-in shares the account information you authorize. We do not need your address, identity documents or payment details for free practice.</p>
    <p>Your display name and mock score may appear on mock leaderboards. Avoid using sensitive personal information as your display name. Security logs record account activity and technical request information to help prevent abuse.</p>
    <p>When you create or change a password through this website, we screen it against Have I Been Pwned’s free Pwned Passwords service. Only the first five characters of a SHA-1 hash are sent for a padded range lookup; your password and full hash are never sent to that service. Passwords are checked only when submitted, not while typing.</p>
    <h2>Optional analytics</h2>
    <p>With your permission, ILoveMocks collects click positions, static control labels, scroll depth, page duration, screen-size groups and layout versions on public practice pages. We also count campaign visits from utm_source, utm_medium and short utm_campaign labels on those pages. Source and medium are grouped into a fixed list; unknown values become “other”. Other URL parameters, including search terms and utm_content, are excluded. Campaign names should never contain personal details. We also measure rounded loading, responsiveness and layout-stability values on consenting public-page visits. These performance values contain no account identifiers or interaction targets and appear in operational hosting logs under the hosting account’s retention settings. Click, scroll and campaign daily aggregates are stored for 30 days. Random per-page visit references are kept for up to two days to prevent retries counting twice; they are not linked to accounts or reused across pages. A short-lived, daily network hash helps limit abuse without storing your IP address in analytics tables. We do not collect form values, page text or session recordings. Authentication, administration, exam sessions and result pages are excluded. We respect browser Do Not Track and Global Privacy Control signals.</p>
    <p>You can change your choice in <Link href="/analytics-preferences">analytics preferences</Link>. Declining analytics does not prevent practice.</p>
    <h2>Storage and service providers</h2>
    <p>Supabase provides accounts, database storage and first-party analytics storage; Vercel hosts the website. Cloudflare Turnstile helps prevent automated abuse during authentication. These services process data in their configured regions, which may be outside India. Historical PostHog heatmap data collected before this change remains subject to that service's configured retention; new heatmap events are no longer sent there.</p>
    <p>When you request an AI explanation, the question and its answer material are sent to Google's Gemini service to generate that explanation. The explanation request does not include your account email or password.</p>
    <p>Your browser keeps your theme and analytics preference. Active exam drafts may be saved on your device so you can recover after a connection interruption. Avoid using a shared browser for private practice, and sign out when finished.</p>
    <h2>Access, correction and deletion</h2>
    <p>To request a copy, correction or deletion of your personal information, contact <a href="mailto:support@ilovemocks.in">support@ilovemocks.in</a> using your account email. We verify ownership before acting. Account data is kept to provide saved practice until you request deletion; limited records may need to be retained for security or legal reasons. Backup copies may remain until their normal expiry.</p>
    <h2>Students under 18</h2>
    <p>If you are under 18, ask your parent or guardian before creating an account or enabling optional analytics. A parent or guardian can contact us about their child's information. Please do not submit sensitive personal information in questions or error reports.</p>
    <h2>Security reports</h2>
    <p>Report suspected vulnerabilities privately to the same contact. Do not include passwords, access tokens or other students' data.</p>
  </article>;
}
