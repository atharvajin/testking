import { NextRequest, NextResponse } from "next/server";
import { adminAccess } from "@/lib/admin-access";
import { readNativeHeatmaps, reportSelection } from "@/lib/native-heatmap-server";
import { HEATMAP_VERSION } from "@/lib/first-party-heatmaps";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const denied = await adminAccess();
    if (denied) return NextResponse.json({ error: "Access denied" }, { status: denied, headers });
    const selection = reportSelection(request.nextUrl.searchParams);
    const data = await readNativeHeatmaps(selection);
    return NextResponse.json({ ...data, currentVersion: HEATMAP_VERSION, checkedAt: new Date().toISOString() }, { headers });
  } catch(error) {
    const invalid = error instanceof Error && error.message === "invalid_filters";
    return NextResponse.json({ error: invalid ? "Choose a valid page, layout and screen size." : "Heatmaps are temporarily unavailable." }, { status: invalid ? 400 : 503, headers });
  }
}
