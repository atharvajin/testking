import { NextRequest, NextResponse } from "next/server";
import { logPageView } from "@/lib/actions";
import {getUser} from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const {data:{user}}=await getUser();
  if(!user)return NextResponse.json({error:"Please sign in."},{status:401});
  try {
    const raw=await req.text();if(raw.length>4096)return NextResponse.json({error:"Request too large."},{status:413});
    const body = JSON.parse(raw);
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
