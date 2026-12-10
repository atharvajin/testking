export const SITE_URL = "https://ilovemocks.in";
export const GUIDE_PATHS = { pattern: "/snap-exam-pattern", syllabus: "/snap-syllabus", "xat-pattern": "/xat-exam-pattern", "xat-syllabus": "/xat-syllabus" } as const;
export function examMockPath(slug: string) { return `/${slug.toLowerCase().replace(/-(?:19|20)\d{2}$/, "")}-mock-test`; }
export function isExamLandingPath(path: string) { return /^\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*-mock-test$/.test(path); }
export function isPrivatePath(path: string) {
  return ["account","admin","analysis","analytics-preferences","challenge","challenges","dashboard","exam","forgot-password","guest-signup","incorrect-questions","leaderboard","login","notebook","personalized-mock","planner","register","reset-password","results","tests","ui-check"].some(segment=>path===`/${segment}`||path.startsWith(`/${segment}/`));
}
