export type HeatmapPoint = { x: number; y: number };
export type HeatmapDevice = "mobile" | "tablet" | "desktop";
export type HeatmapData = { pages: { path: string; clicks: number }[]; cells: { x: number; y: number; clicks: number }[] };

export function heatmapPath(path: string): boolean {
  return ["/", "/exams", "/calendar", "/planner", "/dashboard"].includes(path)
    || /^\/(exams|tests)\/[a-z0-9-]{1,80}$/.test(path);
}
export function heatmapDevice(width: number): HeatmapDevice {
  return width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop";
}
export function heatmapPoint(x: number, y: number, width: number, height: number): HeatmapPoint | null {
  if (![x,y,width,height].every(Number.isFinite) || width<=0 || height<=0 || x<0 || y<0 || x>width || y>height) return null;
  return { x: Math.min(19,Math.floor(x/width*20)), y: Math.min(49,Math.floor(y/height*50)) };
}
export function validHeatmapBatch(value: unknown): value is {sessionId:string;path:string;device:HeatmapDevice;points:HeatmapPoint[]} {
  if (!value || typeof value!=="object") return false;
  const v=value as Record<string,unknown>;
  return typeof v.sessionId==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v.sessionId)
    && typeof v.path==="string" && heatmapPath(v.path) && ["mobile","tablet","desktop"].includes(String(v.device))
    && Array.isArray(v.points) && v.points.length>0 && v.points.length<=25 && v.points.every(p=>p && Number.isInteger(p.x) && p.x>=0 && p.x<20 && Number.isInteger(p.y) && p.y>=0 && p.y<50 && Object.keys(p).length===2);
}
