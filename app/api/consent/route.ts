import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PRIVACY_VERSION } from "@/lib/legal";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  if (Number(req.headers.get("content-length")) > 512) return NextResponse.json({ ok: false }, { status: 413 });
  const body = (await req.json().catch(() => null)) as { granted?: unknown } | null;
  if (typeof body?.granted !== "boolean") return NextResponse.json({ ok: false }, { status: 400 });
  const { error } = await supabase.rpc("record_consent", { p_purpose: "analytics", p_granted: body.granted, p_version: PRIVACY_VERSION });
  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: true });
}
