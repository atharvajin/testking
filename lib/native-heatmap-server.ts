import "server-only";
import { createClient } from "@/lib/supabase/server";
import { analyticsPage } from "@/lib/site-analytics";
import { HEATMAP_VERSION, WIDTHS, type HeatReport } from "@/lib/first-party-heatmaps";

export function reportSelection(params: URLSearchParams) {
  const path = params.get("path") || "/", version = params.get("version") || HEATMAP_VERSION;
  const width = Number(params.get("width") || 1440), days = Number(params.get("days") || 7);
  if (!analyticsPage(path) || path.length > 100 || !/^[a-zA-Z0-9._-]{1,64}$/.test(version) || !WIDTHS.includes(width) || ![1, 7, 30].includes(days)) throw new Error("invalid_filters");
  return { path, version, width, days };
}
export async function readNativeHeatmaps(selection: ReturnType<typeof reportSelection>) {
  const supabase = await createClient();
  const [{data,error},campaignResult]=await Promise.all([
    supabase.rpc("heatmap_report",{p_path:selection.path,p_version:selection.version,p_width:selection.width,p_days:selection.days}),
    Promise.resolve(supabase.rpc("campaign_summary",{p_days:selection.days})).catch(()=>({data:null,error:true})),
  ]);
  if (error || !data) throw new Error("Heatmaps are temporarily unavailable.");
  return {...data,campaigns:Array.isArray(campaignResult.data)?campaignResult.data:[],campaignsAvailable:!campaignResult.error} as HeatReport;
}
