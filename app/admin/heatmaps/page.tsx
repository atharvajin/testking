import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient,getUser } from "@/lib/supabase/server";
import AdminHeatmap from "@/components/AdminHeatmap";
import { heatmapPath,type HeatmapData } from "@/lib/heatmap";

export const dynamic="force-dynamic";
export const metadata={title:"Heatmaps — ILoveMocks Admin"};
export default async function Heatmaps({searchParams}:{searchParams:Promise<{path?:string;device?:string;days?:string}>}) {
  const {data:{user}}=await getUser();
  if(!user)redirect("/login?next=/admin/heatmaps");
  const params=await searchParams;
  const path=typeof params.path==="string"&&heatmapPath(params.path)?params.path:"/";
  const device=["mobile","tablet","desktop"].includes(params.device??"")?params.device!:"desktop";
  const days=[1,7,30].includes(Number(params.days))?Number(params.days):7;
  const supabase=await createClient();
  const {data,error}=await supabase.rpc("get_admin_heatmaps",{p_path:path,p_device:device,p_days:days});
  if(error?.code==="42501")redirect("/dashboard");
  if(error||!data)throw new Error("Could not load heatmaps.");
  const heatmap=data as HeatmapData;
  const paths=[...new Set(["/",path,...heatmap.pages.map(page=>page.path)])];
  return <div className="wrap page"><div className="page-head"><div><Link href="/admin">Admin dashboard</Link><h1>Site heatmaps</h1><p>See where visitors click across your practice site.</p></div><a className="btn btn-ghost" href={`/admin/heatmaps?path=${encodeURIComponent(path)}&device=${device}&days=${days}`}>Refresh data</a></div>
    <form className="mock-filter-row sheet" method="get"><label>Page<select name="path" defaultValue={path}>{paths.map(value=><option key={value} value={value}>{value}</option>)}</select></label><label>Device<select name="device" defaultValue={device}><option value="desktop">Desktop · 1024px+</option><option value="tablet">Tablet · 768–1023px</option><option value="mobile">Mobile · under 768px</option></select></label><label>Period<select name="days" defaultValue={days}><option value={1}>Today</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></label><button className="btn btn-pen">Show heatmap</button></form>
    <div className="heatmap-layout block"><section className="sheet"><h2>{path}</h2><AdminHeatmap data={heatmap}/></section><aside className="sheet"><h2>Pages by clicks</h2>{heatmap.pages.length?<ul>{heatmap.pages.map(page=><li key={page.path}><Link href={`/admin/heatmaps?path=${encodeURIComponent(page.path)}&device=${device}&days=${days}`}>{page.path}</Link> · {page.clicks}</li>)}</ul>:<p>No tracked clicks yet for this device and period.</p>}<p className="muted small">Click positions are batched and retained for 30 days. No form values, question answers, authentication pages, result pages or exam sessions are captured. Browser Do Not Track and Global Privacy Control are respected.</p></aside></div>
  </div>;
}
