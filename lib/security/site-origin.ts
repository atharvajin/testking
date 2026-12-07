import { headers } from "next/headers";

export async function siteOrigin() {
  const origin = (await headers()).get("origin");
  const allowed = ["https://testking.com", "https://testking-one.vercel.app"];
  if (process.env.NODE_ENV !== "production") allowed.push("http://localhost:3000", "http://localhost:3100");
  if (origin && allowed.includes(origin)) return origin;
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  return configured && allowed.includes(configured) ? configured : "https://testking-one.vercel.app";
}
