import { NextRequest, NextResponse } from "next/server";
import { adminAccess } from "@/lib/admin-access";
import { getHeatmapData, getHeatmapPages, heatmapSelection, HeatmapError } from "@/lib/admin-heatmaps";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const denied = await adminAccess();
    if (denied) return NextResponse.json({ error: "Access denied" }, { status: denied, headers });
    const selected = heatmapSelection(request.nextUrl.searchParams);
    const page = (await getHeatmapPages()).find(p=>p.id===selected.id);
    if (!page) return NextResponse.json({ error: "Page unavailable" }, { status:404,headers });
    const data = await getHeatmapData(page,selected.width,selected.days);
    return NextResponse.json({ ...data, checkedAt: new Date().toISOString() }, { headers });
  } catch(error) {
    const code = error instanceof HeatmapError ? error.code : "unavailable";
    return NextResponse.json({ error: code }, { status:code==="invalid"?400:503,headers });
  }
}
