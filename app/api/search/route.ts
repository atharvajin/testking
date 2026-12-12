import { NextResponse } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { buildSearchIndex } from "@/lib/site-search";
export async function GET() {
  try {
    const { exams, tests } = await getCatalog();
    return NextResponse.json({ entries: buildSearchIndex(exams, tests) }, { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
  } catch {
    return NextResponse.json({ error: "Search is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
