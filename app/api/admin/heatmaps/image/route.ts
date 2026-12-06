import { NextRequest } from "next/server";
import { adminAccess } from "@/lib/admin-access";
import { getHeatmapPages, heatmapSelection, posthogRead, HeatmapError } from "@/lib/admin-heatmaps";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff" };
  try {
    const denied = await adminAccess();
    if (denied) return new Response(null,{status:denied,headers});
    const selected = heatmapSelection(request.nextUrl.searchParams);
    const page = (await getHeatmapPages()).find(p=>p.id===selected.id);
    if (!page || !page.widths.includes(selected.width)) return new Response(null,{status:404,headers});
    const response = await posthogRead(`/heatmap_screenshots/${page.id}/content/?width=${selected.width}`);
    if (response.status===202) return new Response(null,{status:202,headers});
    if (response.headers.get("content-type")?.split(";")[0]!=="image/jpeg") throw new HeatmapError("unavailable");
    return new Response(response.body,{headers:{...headers,"Content-Type":"image/jpeg"}});
  } catch(error) { return new Response(null,{status:error instanceof HeatmapError&&error.code==="invalid"?400:503,headers}); }
}
