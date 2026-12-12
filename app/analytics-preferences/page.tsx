import Link from "next/link";
import AnalyticsPreferences from "@/components/AnalyticsPreferences";
export const metadata = { title: "Heatmap analytics preferences" };
export default function AnalyticsPreferencesPage() {
  return <div className="wrap page"><Link href="/">Home</Link><h1>Heatmap analytics preferences</h1><p>Optional analytics help us understand campaign visits, clicks and scrolling on the homepage, exam catalogue and mock instructions. Events are stored by ILoveMocks only after you allow them. We do not collect account identities, exam answers, form values or session recordings. Aggregate data is retained for 30 days.</p><AnalyticsPreferences/></div>;
}
