export type HeatmapPage = { id: string; name: string; url: string; widths: number[] };
export type ClickPoint = { count: number; x: number; y: number; fixed: boolean };
export type ScrollBucket = { depth: number; count: number; cumulative: number };
export type HeatmapData = { clicks: ClickPoint[]; scroll: ScrollBucket[]; truncated: boolean };
export function scrollReach(buckets: ScrollBucket[], depth: number): number {
  const total=buckets.reduce((sum,b)=>sum+b.count,0);
  if(!total)return 0;
  const bucket=Math.floor(depth/100)*100;
  return Math.min(100,Math.round((buckets.find(b=>b.depth>=bucket)?.cumulative||0)/total*100));
}
