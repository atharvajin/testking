import Link from "next/link";
import { redirect } from "next/navigation";
import { adminAccess } from "@/lib/admin-access";
import { getHeatmapPages, HeatmapError } from "@/lib/admin-heatmaps";
import { getPosthogStatus } from "@/lib/posthog-status";
import AdminHeatmaps from "@/components/AdminHeatmaps";
import type { HeatmapPage } from "@/lib/heatmap-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Visitor heatmaps" };
export default async function Heatmaps() {
  const denied=await adminAccess();
  if(denied===401)redirect("/login?next=/admin/heatmaps");
  if(denied)redirect("/dashboard");
  const providerPromise=getPosthogStatus(process.env.NEXT_PUBLIC_POSTHOG_KEY,process.env.NEXT_PUBLIC_POSTHOG_HOST);
  let pages:HeatmapPage[]=[],error="";
  try{pages=await getHeatmapPages();}catch(reason){error=reason instanceof HeatmapError?reason.code:"unavailable";}
  const provider=await providerPromise;
  return <div className="wrap page"><div className="page-head"><div><Link href="/admin">Admin dashboard</Link><h1>Visitor heatmaps</h1><p>See what visitors click and how far they scroll.</p></div></div><AdminHeatmaps pages={pages} initialError={error} collection={provider.state}/></div>;
}
