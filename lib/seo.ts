import type { Metadata } from "next";
import { SITE_URL } from "@/lib/public-routes";
export { SITE_URL };
export function publicMetadata(path: string, title?: string, description?: string): Metadata {
  const cleanPath = path.split(/[?#]/)[0];
  return { ...(title ? { title } : {}), ...(description ? { description } : {}), alternates: { canonical: SITE_URL + cleanPath }, robots: { index: process.env.VERCEL_ENV !== "preview", follow: true } };
}
export const PRIVATE_METADATA: Metadata = { robots: { index: false, follow: true } };
