import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import AnalyticsPreferences from "@/components/AnalyticsPreferences";
import { analyticsProjectUrl } from "@/lib/site-analytics";
import { getPosthogStatus } from "@/lib/posthog-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Heatmaps" };
export default async function Heatmaps() {
  const {data:{user}} = await getUser();
  if (!user) redirect("/login?next=/admin/heatmaps");
  const supabase = await createClient();
  const {data:profile,error} = await supabase.from("profiles").select("is_admin,is_banned").eq("id",user.id).maybeSingle();
  if (error) throw new Error("Could not check admin access.");
  if (!profile?.is_admin || profile.is_banned) redirect("/dashboard");
  const projectDashboard = analyticsProjectUrl(process.env.POSTHOG_PROJECT_ID,process.env.NEXT_PUBLIC_POSTHOG_HOST);
  const dashboard = projectDashboard || `${process.env.NEXT_PUBLIC_POSTHOG_HOST === "https://eu.i.posthog.com" ? "https://eu.posthog.com" : "https://us.posthog.com"}/heatmaps`;
  const configured = !!process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const provider = await getPosthogStatus(process.env.NEXT_PUBLIC_POSTHOG_KEY,process.env.NEXT_PUBLIC_POSTHOG_HOST);
  return <div className="wrap page">
    <div className="page-head"><div><Link href="/admin">Admin dashboard</Link><h1>Site heatmaps</h1><p>Click and scroll maps over your actual public pages, provided by PostHog.</p></div>{configured && <a className="btn btn-pen" href={dashboard} target="_blank" rel="noopener noreferrer">Open PostHog heatmaps</a>}</div>
    <p className="notice">This Admin page is excluded from recording. Clicking here or refreshing this page does not create heatmap data for your homepage.</p>
    <section className="sheet analytics-preferences"><h2>{configured?"PostHog project connected":"PostHog setup is incomplete"}</h2><p>{configured?"View real heatmaps in your PostHog project. This page shows setup and browser diagnostics, rather than a simulated density grid.":"Recording is off until the project is connected. A blank chart would not mean the integration is working."}</p>{!configured&&<a className="btn btn-ghost" href="https://app.posthog.com/" target="_blank" rel="noopener noreferrer">Open PostHog setup</a>}</section>
    {configured&&<section className="sheet analytics-preferences"><h2>PostHog project settings</h2><p>{provider.state==="enabled"?"Heatmaps are enabled in the project.":provider.state==="disabled"?"Heatmaps are disabled in PostHog. Enable them in Settings → Autocapture & heatmaps.":"Could not verify the project settings. Check the project token, region and connection in PostHog."}</p>{provider.captureUrls.length?<><p>Allowed capture URLs reported by PostHog:</p><ul>{provider.captureUrls.map(url=><li key={url}><code>{url}</code></li>)}</ul></>:<p>No capture URL list was reported. On the free plan, save your three capture URL patterns in PostHog before testing.</p>}</section>}
    <AnalyticsPreferences configured={configured}/>
    <section className="sheet analytics-preferences"><h2>Verify a test visit</h2><ol><li>Open the <Link href="/">homepage</Link> and allow optional analytics if your browser has not opted out.</li><li>Click a practice category, open a mock’s instructions and scroll those pages.</li><li>Open PostHog’s live activity to confirm events arrived. Then view Heatmaps for the same URL, device and period. Provider processing is not instantaneous.</li></ol><p>Authentication, Admin, notebook, results and active exam pages are excluded. No account identities, form values or answers are sent, and session replay is disabled.</p><p>The free plan uses three allowed URL patterns: homepage, exam catalogue and mock instructions. Data from before setup is not reconstructed. Browser blockers and privacy opt-outs can prevent a test visit from appearing.</p></section>
  </div>;
}
