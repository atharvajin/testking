import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-static";

export async function GET() {
  const logo = await readFile(join(process.cwd(), "public/brand/ilovemocks-logo.png"));
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", background: "#f6f7fc", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: 70, borderBottom: "18px solid #6246ff" }}>
      {/* The original brand asset is embedded so image generation needs no external requests. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/png;base64,${logo.toString("base64")}`} alt="iLoveMocks" width={900} height={300} />
      <div style={{ display: "flex", fontSize: 40, color: "#17213f", marginTop: 30 }}>Practise. Review. Improve.</div>
      <div style={{ display: "flex", fontSize: 24, color: "#58627c", marginTop: 20 }}>ilovemocks.in</div>
    </div>,
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } },
  );
}
