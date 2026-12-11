import type { Metadata } from "next";
import { SITE_URL } from "@/lib/public-routes";
export { SITE_URL };
export const SITE_TITLE = "iLoveMocks: All Indian Mock Exams";
export const SITE_DESCRIPTION = "Prepare for Indian exams with full-length mocks, sectional practice, previous year papers and detailed results.";
export function publicMetadata(path: string, title?: string, description?: string): Metadata {
  const cleanPath = path.split(/[?#]/)[0];
  const url = SITE_URL + cleanPath;
  const image = { url: SITE_URL + "/social-preview", width: 1200, height: 630, alt: "iLoveMocks — Mocks for all exams in India" };
  return {
    ...(title ? { title } : {}), description: description ?? SITE_DESCRIPTION,
    alternates: { canonical: url }, robots: { index: process.env.VERCEL_ENV !== "preview", follow: true },
    openGraph: { type: "website", siteName: "iLoveMocks", locale: "en_IN", title: title ?? SITE_TITLE, description: description ?? SITE_DESCRIPTION, url, images: [image] },
    twitter: { card: "summary_large_image", title: title ?? SITE_TITLE, description: description ?? SITE_DESCRIPTION, images: [image.url] },
  };
}
export const PRIVATE_METADATA: Metadata = { robots: { index: false, follow: true } };
