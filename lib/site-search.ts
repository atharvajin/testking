import { guides } from "@/lib/guides";
import { GUIDE_PATHS, examMockPath } from "@/lib/public-routes";
import type { Exam, TestMeta } from "@/lib/types";

export type SearchResult = { title: string; href: string; description: string; kind: string; terms?: string };
export function searchSite(query: string, exams: Exam[], tests: TestMeta[]): SearchResult[] {
  const normalized = query.trim().toLocaleLowerCase("en-IN").slice(0, 120);
  if (!normalized) return [];
  const words = normalized.split(/\s+/).slice(0, 10);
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
  ];
  return pages.filter(page=>page.href&&words.every(word=>(page.title+" "+page.description+" "+(page.terms??"")).toLocaleLowerCase("en-IN").includes(word)))
    .sort((a,b)=>Number(b.title.toLowerCase().includes(normalized))-Number(a.title.toLowerCase().includes(normalized))||a.title.localeCompare(b.title)).slice(0, 40)
    .map(({terms:_,...page})=>page);
}
