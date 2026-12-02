import { NextRequest, NextResponse } from "next/server";
import { logPageView } from "@/lib/actions";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await logPageView({
      sessionId: body.sessionId,
      path: body.path,
      referrer: body.referrer,
      userAgent: body.userAgent,
      screenWidth: body.screenWidth,
      screenHeight: body.screenHeight,
      timeOnPageMs: body.timeOnPageMs,
      dropped: body.dropped,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
