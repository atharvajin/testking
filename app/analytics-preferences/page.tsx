import Link from "next/link";
import AnalyticsPreferences from "@/components/AnalyticsPreferences";
export const metadata = { title: "Heatmap analytics preferences" };
export default function AnalyticsPreferencesPage() {
  return <div className="wrap page"><Link href="/">Home</Link><h1>Heatmap analytics preferences</h1><p>Optional heatmap analytics helps us understand clicks and scrolling on the homepage, exam catalogue and mock instructions. PostHog receives these events only after you allow them. We do not send account identities, exam answers or form values, and session replay is disabled.</p><AnalyticsPreferences configured={!!process.env.NEXT_PUBLIC_POSTHOG_KEY}/></div>;
}
