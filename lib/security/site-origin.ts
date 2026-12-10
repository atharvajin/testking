import { headers } from "next/headers";
import { SITE_URL } from "@/lib/public-routes";

const PREVIEW_ORIGIN = "https://dev.ilovemocks.in";
const PRODUCTION_ALIAS = "https://testking-one.vercel.app";
const LOCAL_ORIGINS = ["http://localhost:3000", "http://localhost:3100"];

export async function siteOrigin() {
  const request = await headers();
  const preview = process.env.VERCEL_ENV === "preview";
  const local = process.env.NODE_ENV !== "production";
  const fallback = preview ? PREVIEW_ORIGIN : SITE_URL;
  const allowed = preview
    ? [PREVIEW_ORIGIN]
    : [SITE_URL, PRODUCTION_ALIAS, ...(local ? LOCAL_ORIGINS : [])];

  for (const candidate of [
    request.get("origin"),
    request.get("host") && `https://${request.get("host")}`,
    process.env.NEXT_PUBLIC_SITE_URL,
  ]) {
    if (candidate && allowed.includes(candidate)) return candidate;
  }
  return fallback;
}
