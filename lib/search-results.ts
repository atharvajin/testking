export type SearchResult = { title: string; href: string; description: string; kind: string; terms?: string };
export function filterSearchResults(query: string, entries: SearchResult[], limit = 40): SearchResult[] {
  const normalized = query.trim().toLocaleLowerCase("en-IN").slice(0, 120);
  const words = normalized.split(/\s+/).filter(Boolean).slice(0, 10);
  return entries.filter(page => page.href && words.every(word => (page.title + " " + page.description + " " + (page.terms ?? "")).toLocaleLowerCase("en-IN").includes(word)))
    .sort((a, b) => Number(b.title.toLowerCase().includes(normalized)) - Number(a.title.toLowerCase().includes(normalized)) || a.title.localeCompare(b.title))
    .slice(0, limit).map(({ terms: _, ...page }) => page);
}
export const SEARCH_SHORTCUTS: SearchResult[] = [
  {title:"All mock tests",href:"/exams",description:"Choose an exam and explore its available papers.",kind:"Page"},
  {title:"Exam guides",href:"/guides",description:"Exam patterns, syllabus and preparation guides.",kind:"Page"},
  {title:"Exam calendar",href:"/calendar",description:"Dates, deadlines and upcoming exam milestones.",kind:"Page"},
  {title:"Mistake notebook",href:"/notebook",description:"Revisit the questions you missed. Sign-in required.",kind:"Workspace"},
  {title:"Study planner",href:"/planner",description:"Your study sessions and target exams. Sign-in required.",kind:"Workspace"},
];
