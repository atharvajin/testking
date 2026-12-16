import type { ParsedQuestion } from "@/lib/question-bank-parse";

export const XAT_SECTIONS = [
  { slug: "verbal-ability-logical-reasoning", name: "Verbal Ability & Logical Reasoning", count: 26, aliases: ["valr", "valogicalreasoning", "verbalabilityandlogicalreasoning", "verbalabilitylogicalreasoning"] },
  { slug: "decision-making", name: "Decision Making", count: 21, aliases: ["dm", "decisionmaking"] },
  { slug: "quantitative-aptitude-data-interpretation", name: "Quantitative Aptitude & Data Interpretation", count: 28, aliases: ["qadi", "qaanddi", "quantitativeaptitudedatainterpretation", "quantitativeaptitudeanddatainterpretation"] },
  { slug: "general-knowledge", name: "General Knowledge", count: 20, aliases: ["gk", "generalknowledge"] },
] as const;
export type XatRules = { exam_slug: "xat"; year: number; part1_seconds: number; gk_seconds: number; free_skips: number; skip_penalty: number };
export const XAT_EDITIONS = [2020,2021,2022,2023,2024,2026,2027] as const;
export function xatEdition(year:number) {
  if(!(XAT_EDITIONS as readonly number[]).includes(year))return null;
  const historical=year<=2024;
  const part1Minutes=year<=2022?165:historical?175:170;
  const finalMinutes=year<=2021?15:year===2022?25:historical?35:10;
  const counts={"verbal-ability-logical-reasoning":26,"decision-making":year===2023?22:21,"quantitative-aptitude-data-interpretation":28,"general-knowledge":historical?25:20};
  return {year,part1Minutes,finalMinutes,minutes:part1Minutes+finalMinutes,counts,freeSkips:year===2027?12:8,
    practiceNote:year===2022?"MCQ-only PYQ practice. The original final 25-minute period included GK and essay writing. Here that period is available for GK; essay prompts are supplied separately and are not scored.":year===2023||year===2024?"MCQ-only PYQ practice. The original final 35 minutes included a typing check, GK and essay writing. Here that period is available for GK; typing and essays are not simulated or scored.":""};
}
export function normalizeBankSections(rows: ParsedQuestion[], exam: string) {
  if (exam !== "xat") {
    if(rows.some(row=>row.stem.includes("[[xat-award:2023]]")))throw new Error("Full credit is reserved for cancelled XAT 2023 questions.");
    if (rows.some(row => row.options.length !== 4)) throw new Error("SNAP questions require four options. Choose XAT for five-option questions.");
    return rows;
  }
  const counters = new Map<string,number>();
  return rows.map(row => {
    const key=row.section_name.toLowerCase().replace(/[^a-z]/g, "");
    const section=XAT_SECTIONS.find(section => section.aliases.some(alias=>alias===key) || section.slug.replace(/-/g, "")===key);
    if(!section)throw new Error(`Unknown XAT section: ${row.section_name}. Use VALR, DM, QADI or GK.`);
    if(row.options.length!==5)throw new Error("Every XAT question requires five distinct options, including option_e.");
    const position=(counters.get(section.slug)??0)+1;counters.set(section.slug,position);
    return {...row,section_slug:section.slug,section_name:section.name,position};
  });
}
export function validateXatPaper(rows: ParsedQuestion[], kind: string, year: number, minutes: number) {
  const edition=xatEdition(year);
  if(!edition)throw new Error("Choose a supported XAT year: 2020–2024, 2026 or 2027.");
  const normalized=normalizeBankSections(rows,"xat");
  if(normalized.some(row=>row.stem.includes("[[xat-award:2023]]") && (year!==2023||row.section_slug!=="quantitative-aptitude-data-interpretation")))throw new Error("Full credit is reserved for cancelled XAT 2023 Quant/DI questions.");
  if(kind==="full_length" || kind==="pyq") {
    if(minutes!==edition.minutes)throw new Error(`XAT ${year} MCQ practice requires ${edition.minutes} minutes: ${edition.part1Minutes} for Part 1 and ${edition.finalMinutes} for the final period.`);
    for(const section of XAT_SECTIONS){const count=edition.counts[section.slug];if(normalized.filter(row=>row.section_slug===section.slug).length!==count)throw new Error(`XAT ${year} papers need ${count} ${section.name} questions.`);}
  } else if(kind==="sectional_sprint" && new Set(normalized.map(row=>row.section_slug)).size!==1)throw new Error("A sectional XAT paper must contain exactly one section.");
  else if(normalized.some(row=>row.section_slug==="general-knowledge") && normalized.some(row=>row.section_slug!=="general-knowledge"))throw new Error("For shorter practice, keep GK separate from Part 1 so timing and scoring stay clear.");
  return normalized;
}
export function xatQuestionAllowed(rules: XatRules | undefined, sectionSlug: string, remaining: number) {
  if(!rules || !rules.gk_seconds || !rules.part1_seconds)return remaining>0;
  return remaining>0 && (sectionSlug==="general-knowledge" ? remaining<=rules.gk_seconds : remaining>rules.gk_seconds);
}
