import { validCampaign, type Campaign, type CampaignSummary } from "@/lib/campaigns";
import { analyticsPage } from "@/lib/site-analytics";

export const HEATMAP_VERSION = process.env.NEXT_PUBLIC_HEATMAP_VERSION || "local-dev";
// Keep the existing exam heatmap history and database page validation intact.
export function heatmapStoragePath(path: string) {
  const exam = /^\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)-mock-test$/.exec(path);
  return exam ? `/exams/${exam[1]}` : path;
}
export const WIDTHS = [360, 400, 768, 1024, 1280, 1440, 1920, 2560];
export const viewportBucket = (width: number) => WIDTHS.reduce((best, next) => Math.abs(next - width) < Math.abs(best - width) ? next : best);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const SELECTOR = /^[a-z][a-z0-9-]*(?::nth-of-type\([1-9][0-9]{0,2}\))?(?:>[a-z][a-z0-9-]*(?::nth-of-type\([1-9][0-9]{0,2}\))?){0,7}$/;
export type HeatPoint = { x: number; y: number; selector: string; rx: number; ry: number; fixed: boolean; label: string };
export type HeatBatch = { visit: string; seq: number; path: string; version: string; width: number; height: number; depth: number; duration: number; exit: boolean; failures: number; points: HeatPoint[]; campaign?: Campaign };
export type HeatPage = { path: string; version: string; width: number; views: number; clicks: number; last_seen: string };
export type HeatReport = {
  campaigns?: CampaignSummary[]; campaignsAvailable?: boolean;
  pages: HeatPage[]; clicks: (HeatPoint & { count: number })[];
  scroll: { depth: number; views: number }[];
  totals: { views: number; clicks: number; exits: number; duration: number };
  health: { accepted: number; rejected: number; failures: number; retries: number; last_success: string | null; last_failure: string | null; last_error: string | null };
};
const integer = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
export function safeSelector(value: unknown): value is string { return typeof value === "string" && value.length <= 300 && SELECTOR.test(value); }
export function validateHeatBatch(value: unknown): value is HeatBatch {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const b = value as HeatBatch;
  if (Object.keys(b).some(k => !["visit", "seq", "path", "version", "width", "height", "depth", "duration", "exit", "failures", "points", "campaign"].includes(k))) return false;
  return (!("campaign" in b) || validCampaign(b.campaign)) && typeof b.visit === "string" && UUID.test(b.visit) && integer(b.seq, 1, 200)
    && typeof b.path === "string" && b.path.length <= 100 && analyticsPage(b.path)
    && typeof b.version === "string" && /^[a-zA-Z0-9._-]{1,64}$/.test(b.version)
    && WIDTHS.includes(b.width) && integer(b.height, 1, 100000) && integer(b.depth, 0, 100)
    && integer(b.duration, 0, 7200000) && typeof b.exit === "boolean" && integer(b.failures, 0, 3)
    && Array.isArray(b.points) && b.points.length <= 25 && b.points.every(p => p && typeof p === "object"
      && Object.keys(p).every(k => ["x", "y", "selector", "rx", "ry", "fixed", "label"].includes(k))
      && integer(p.x, 0, 10000) && integer(p.y, 0, 10000) && integer(p.rx, 0, 10000) && integer(p.ry, 0, 10000)
      && typeof p.fixed === "boolean" && safeSelector(p.selector) && typeof p.label === "string" && /^[a-zA-Z0-9 /·_-]{1,80}$/.test(p.label));
}
export function heatReach(rows: HeatReport["scroll"], percent: number): number {
  const total = rows.reduce((n, r) => n + r.views, 0);
  return total ? Math.round(rows.filter(r => r.depth >= percent).reduce((n, r) => n + r.views, 0) / total * 100) : 0;
}
