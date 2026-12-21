import { guides } from "@/lib/guides";
import { GUIDE_PATHS, examMockPath } from "@/lib/public-routes";
import type { Exam, TestMeta } from "@/lib/types";
import { PRACTICE_EXAMS } from "@/lib/practice-exams";

import { filterSearchResults, type SearchResult } from "@/lib/search-results";
export type { SearchResult } from "@/lib/search-results";
export function buildSearchIndex(exams: Exam[], tests: TestMeta[]): SearchResult[] {
  const pages: SearchResult[] = [
    {title:"Exam calendar",href:"/calendar",description:"Follow exam dates, admit cards, deadlines and results.",kind:"Page"},
    {title:"Study planner",href:"/planner",description:"Plan your study sessions and target exams. Sign-in required.",kind:"Workspace"},
    {title:"Mistake notebook",href:"/notebook",description:"Review your missed questions. Sign-in required.",kind:"Workspace"},
    {title:"Practice dashboard",href:"/dashboard",description:"Your mock attempts, saved progress and analysis. Sign-in required.",kind:"Workspace"},
    {title:"Contact support",href:"/contact",description:"Get account help, report a content correction or ask about privacy.",kind:"Page"},
    {title:"About iLoveMocks",href:"/about",description:"Learn about our independent practice platform and content.",kind:"Page"},
    {title:"Privacy policy",href:"/privacy",description:"How account information and optional analytics are handled.",kind:"Page"},
    {title:"Terms of use",href:"/terms",description:"Rules for using the practice platform.",kind:"Page"},
    ...exams.filter(exam=>exam.status==="live").map(exam=>({title:exam.name+" mock tests",href:examMockPath(exam.slug),description:exam.tagline??"Explore available practice papers.",kind:"Exam"})),
    ...tests.filter(test=>test.status==="live").map(test=>({title:test.name,href:"/tests/"+test.slug,description:test.description??`${test.total_questions} questions in ${test.duration_minutes} minutes.`,kind:"Mock"})),
    ...guides.map(guide=>({title:guide.title,href:GUIDE_PATHS[guide.slug as keyof typeof GUIDE_PATHS],description:guide.description,kind:"Guide",terms:guide.blocks.map(block=>[block.h,...block.items].join(" ")).join(" ")})),
    ...PRACTICE_EXAMS.flatMap(exam=>["exam-pattern","syllabus"].map(kind=>({title:`${exam.name} ${exam.year} ${kind==="syllabus"?"syllabus checklist":"exam pattern"}`,href:`/${exam.slug}-${kind}`,description:exam.notice,kind:"Guide",terms:exam.sections.map(section=>[section.name,...section.topics].join(" ")).join(" ")}))),
  ];
  return pages.filter(page => page.href);
}
export function searchSite(query: string, exams: Exam[], tests: TestMeta[]): SearchResult[] {
  return query.trim() ? filterSearchResults(query, buildSearchIndex(exams, tests)) : [];
}
