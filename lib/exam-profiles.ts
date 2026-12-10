import type { ParsedQuestion } from "@/lib/question-bank-parse";

export const XAT_SECTIONS = [
  { slug: "verbal-ability-logical-reasoning", name: "Verbal Ability & Logical Reasoning", count: 26, aliases: ["valr", "valogicalreasoning", "verbalabilityandlogicalreasoning", "verbalabilitylogicalreasoning"] },
  { slug: "decision-making", name: "Decision Making", count: 21, aliases: ["dm", "decisionmaking"] },
  { slug: "quantitative-aptitude-data-interpretation", name: "Quantitative Aptitude & Data Interpretation", count: 28, aliases: ["qadi", "qaanddi", "quantitativeaptitudedatainterpretation", "quantitativeaptitudeanddatainterpretation"] },
  { slug: "general-knowledge", name: "General Knowledge", count: 20, aliases: ["gk", "generalknowledge"] },
] as const;
export type XatRules = { exam_slug: "xat"; year: number; part1_seconds: number; gk_seconds: number; free_skips: number; skip_penalty: number };
export function normalizeBankSections(rows: ParsedQuestion[], exam: string) {
  if (exam !== "xat") {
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
  if(![2026,2027].includes(year))throw new Error("Choose the supported XAT pattern: 2026 or 2027.");
  const normalized=normalizeBankSections(rows,"xat");
  if(kind==="full_length" || kind==="pyq") {
    if(minutes!==180)throw new Error("A full XAT paper requires 180 minutes: 170 for Part 1 and 10 for GK.");
    for(const section of XAT_SECTIONS)if(normalized.filter(row=>row.section_slug===section.slug).length!==section.count)throw new Error(`Full XAT papers need ${section.count} ${section.name} questions (95 total).`);
  } else if(kind==="sectional_sprint" && new Set(normalized.map(row=>row.section_slug)).size!==1)throw new Error("A sectional XAT paper must contain exactly one section.");
  else if(normalized.some(row=>row.section_slug==="general-knowledge") && normalized.some(row=>row.section_slug!=="general-knowledge"))throw new Error("For shorter practice, keep GK separate from Part 1 so timing and scoring stay clear.");
  return normalized;
}
export function xatQuestionAllowed(rules: XatRules | undefined, sectionSlug: string, remaining: number) {
  if(!rules || !rules.gk_seconds || !rules.part1_seconds)return remaining>0;
  return remaining>0 && (sectionSlug==="general-knowledge" ? remaining<=rules.gk_seconds : remaining>rules.gk_seconds);
}
