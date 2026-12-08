import { NextRequest, NextResponse } from "next/server";
import { createHmac, randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { validateHeatBatch } from "@/lib/first-party-heatmaps";
const rateSalt = process.env.SECURITY_IP_SALT || randomBytes(32).toString("hex");

export async function POST(req: NextRequest) {
  const respond = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (req.cookies.get("ilovemocks_analytics")?.value !== "accepted" || req.headers.get("sec-gpc") === "1" || req.headers.get("dnt") === "1") return respond({ error: "consent_required" }, 403);
  const address = (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown").split(",")[0].trim();
  const network = createHmac("sha256", rateSalt).update(`${new Date().toISOString().slice(0, 10)}:${address}`).digest("hex");
  const fail = async (code: string, status: number) => {
    try { const client = await createClient(); await client.rpc("note_heatmap_failure", { p_network: network, p_code: code }); } catch { console.error("Heatmap diagnostics unavailable"); }
    return respond({ error: code }, status);
  };
  if (Number(req.headers.get("content-length")) > 20000) return fail("too_large", 413);
  try {
    const raw = await req.text();
    if (raw.length > 20000) return fail("too_large", 413);
    const batch: unknown = JSON.parse(raw);
    if (!validateHeatBatch(batch)) return fail("invalid_batch", 400);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("ingest_heatmap", { p_batch: batch, p_network: network });
    if (error) { console.error("Heatmap batch rejected", { code: error.code }); return fail("collection_unavailable", 503); }
    if (!data?.ok) return respond({ error: data?.error || "collection_unavailable" }, 429);
    return respond({ ok: true });
  } catch { return fail("invalid_request", 400); }
}
