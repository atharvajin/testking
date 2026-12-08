import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PRIVACY_VERSION } from "@/lib/legal";
import { heatmapNetwork } from "@/lib/heatmap-network";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (Number(req.headers.get("content-length")) > 512) return NextResponse.json({ ok: false }, { status: 413 });
  const body = (await req.json().catch(() => null)) as { granted?: unknown } | null;
  if (typeof body?.granted !== "boolean") return NextResponse.json({ ok: false }, { status: 400 });
  const granted = body.granted && req.headers.get("sec-gpc") !== "1" && req.headers.get("dnt") !== "1";
  if (user) {
    const { error } = await supabase.rpc("record_consent", { p_purpose: "analytics", p_granted: granted, p_version: PRIVACY_VERSION });
    if (error) {
      console.error("Analytics consent acknowledgement failed", { code: error.code });
      await supabase.rpc("note_heatmap_failure", { p_network: heatmapNetwork(req.headers), p_code: "consent_unavailable" });
      return NextResponse.json({ ok: false }, { status: 503 });
    }
  }
  const response = NextResponse.json({ ok: true, granted });
  response.cookies.set("ilovemocks_analytics", granted ? "accepted" : "declined", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 180 * 86400 });
  return response;
}
