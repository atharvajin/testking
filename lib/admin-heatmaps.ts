import "server-only";
import { analyticsPage } from "@/lib/site-analytics";
import type { HeatmapData, HeatmapPage } from "@/lib/heatmap-view";

// This integration reads aggregates only; no session identities leave the server.
export class HeatmapError extends Error {
  constructor(public code: "missing" | "access" | "unavailable" | "invalid") { super(code); }
}
export function posthogReadConfig() {
  const key = process.env.POSTHOG_PERSONAL_API_KEY;
  const project = process.env.POSTHOG_PROJECT_ID;
  if (!key || !project || !/^\d+$/.test(project)) throw new HeatmapError("missing");
  const origin = process.env.NEXT_PUBLIC_POSTHOG_HOST === "https://eu.i.posthog.com" ? "https://eu.posthog.com" : "https://us.posthog.com";
  return { key, base: `${origin}/api/projects/${project}` };
}
export function publicHeatmapUrl(value: unknown): string | null {
  try {
    const url = new URL(String(value));
    if (url.protocol !== "https:" || !["testking-one.vercel.app", "testking.com"].includes(url.host) || url.username || url.password || url.search || url.hash || !analyticsPage(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}
export async function posthogRead(path: string): Promise<Response> {
  const { key, base } = posthogReadConfig();
  try {
    const response = await fetch(base + path, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) });
    if ([401,403].includes(response.status)) throw new HeatmapError("access");
    if (!response.ok) throw new HeatmapError("unavailable");
    return response;
  } catch (error) { if (error instanceof HeatmapError) throw error; throw new HeatmapError("unavailable"); }
}
export async function getHeatmapPages(): Promise<HeatmapPage[]> {
  const response = await posthogRead("/saved/?limit=100&type=screenshot");
  const body = await response.json();
  if (!Array.isArray(body.results)) throw new HeatmapError("unavailable");
  return body.results.flatMap((row: Record<string, unknown>) => {
    const url = publicHeatmapUrl(row.url);
    // A screenshot must describe the same page whose coordinates we read.
    if (!url || row.deleted || (row.data_url && publicHeatmapUrl(row.data_url) !== url) || !/^[a-f\d-]{36}$/i.test(String(row.id))) return [];
    const widths = Array.isArray(row.snapshots) ? row.snapshots.filter(s => s?.has_content === true && Number.isInteger(s.width) && s.width >= 320 && s.width <= 2560).map(s => s.width as number) : [];
    return [{ id: String(row.id), name: typeof row.name === "string" ? row.name.slice(0,100) : new URL(url).pathname, url, widths: [...new Set(widths)].sort((a,b)=>a-b) }];
  });
}
export function heatmapSelection(params: URLSearchParams) {
  const id = params.get("page") || "";
  const width = Number(params.get("width") || 1280);
  const days = Number(params.get("days") || 7);
  if (!/^[a-f\d-]{36}$/i.test(id) || !Number.isInteger(width) || width < 320 || width > 2560 || ![1,7,30,90].includes(days)) throw new HeatmapError("invalid");
  return { id, width, days };
}
function validCount(value: unknown): value is number { return typeof value === "number" && Number.isFinite(value) && value >= 0; }
export function normalizeHeatmapData(clicks: unknown, scroll: unknown): HeatmapData {
  const a = clicks as { results?: Record<string,unknown>[]; has_more?: boolean };
  const b = scroll as { results?: Record<string,unknown>[] };
  if (!Array.isArray(a?.results) || !Array.isArray(b?.results)) throw new HeatmapError("unavailable");
  return {
    clicks: a.results.filter(p => validCount(p.count) && validCount(p.pointer_relative_x) && p.pointer_relative_x <= 1 && validCount(p.pointer_y) && typeof p.pointer_target_fixed === "boolean").map(p => ({ count: p.count as number, x: p.pointer_relative_x as number, y: p.pointer_y as number, fixed: p.pointer_target_fixed as boolean })),
    scroll: b.results.filter(p => validCount(p.scroll_depth_bucket) && validCount(p.bucket_count) && validCount(p.cumulative_count)).map(p => ({ depth: p.scroll_depth_bucket as number, count: p.bucket_count as number, cumulative: p.cumulative_count as number })).sort((a,b)=>a.depth-b.depth),
    truncated: a.has_more === true,
  };
}
export async function getHeatmapData(page: HeatmapPage, width: number, days: number): Promise<HeatmapData> {
  if (!page.widths.includes(width)) throw new HeatmapError("invalid");
  const now=Date.now();
  const index=page.widths.indexOf(width),previous=page.widths[index-1],next=page.widths[index+1];
  // Nearest-preview ranges avoid gaps between available screenshot sizes.
  const min=previous?Math.floor((previous+width)/2)+1:0;
  const max=next?Math.floor((next+width)/2):10000;
  const params = new URLSearchParams({ url_exact: page.url, timestamp_from: new Date(now-days*86400000).toISOString(), timestamp_to: new Date(now).toISOString(), aggregation: "total_count", viewport_width_min: String(min), viewport_width_max: String(max), limit: "5000" });
  const responses = await Promise.all(["click", "scrolldepth"].map(type=>posthogRead(`/heatmaps/?${params}&type=${type}`).then(r=>r.json())));
  return normalizeHeatmapData(responses[0],responses[1]);
}
