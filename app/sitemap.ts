import type { MetadataRoute } from "next";
import { getExams } from "@/lib/queries";
import { SITE_URL, GUIDE_PATHS, examMockPath } from "@/lib/public-routes";
import { PRACTICE_EXAMS } from "@/lib/practice-exams";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.VERCEL_ENV === "preview") return [];
  const exams = await getExams();
  return ["/", "/exams", "/guides", "/calendar", "/about", "/contact", "/privacy", "/terms", ...Object.values(GUIDE_PATHS), ...PRACTICE_EXAMS.flatMap(exam=>[`/${exam.slug}-exam-pattern`,`/${exam.slug}-syllabus`]), ...exams.filter(exam=>exam.status==="live").map(exam=>examMockPath(exam.slug))].map(path=>({url:SITE_URL+path}));
}
