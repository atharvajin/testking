import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { validHeatmapBatch } from "@/lib/heatmap";

export async function POST(request:NextRequest) {
  if(request.headers.get("origin")!==request.nextUrl.origin)return new NextResponse(null,{status:403});
  try {
    const raw=await request.text();
    if(raw.length>4096)return new NextResponse(null,{status:413});
    const batch:unknown=JSON.parse(raw);
    if(!validHeatmapBatch(batch))return new NextResponse(null,{status:400});
    const supabase=await createClient();
    const {error}=await supabase.rpc("record_heatmap_clicks",{p_session_id:batch.sessionId,p_path:batch.path,p_device:batch.device,p_points:batch.points});
    return new NextResponse(null,{status:error?400:204});
  }catch{return new NextResponse(null,{status:400});}
}
