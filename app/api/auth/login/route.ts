import { NextRequest, NextResponse } from "next/server";
import { passwordSignIn } from "@/lib/auth-actions";
import { mutationIsSameOrigin } from "@/lib/security/csp";

export async function POST(request: NextRequest) {
  if (!mutationIsSameOrigin(request.headers.get("origin"), request.url, request.headers.get("sec-fetch-site"))) {
    return NextResponse.json({ ok: false, error: "Please sign in from this website." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || 0) > 16384) {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 413 });
  }
  try {
    const body = await request.json();
    const result = await passwordSignIn(body.email, body.password, body.next, body.captcha);
    return NextResponse.json(result, { status: result.ok ? 200 : 400, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not complete sign-in. Please try again." }, { status: 503 });
  }
}
