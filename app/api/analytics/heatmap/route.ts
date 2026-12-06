import { NextResponse } from "next/server";

export async function POST() {
  // Older open tabs must not keep writing to the retired collector.
  return new NextResponse(null,{status:410});
}
