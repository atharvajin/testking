import type { ParsedQuestion } from "@/lib/question-bank-parse";

// These profiles cover single-answer MCQ papers only. Numeric, multi-select and
// adaptive examinations must get their own runner support before being added.
export type PracticeExam = {
  slug: string;
  name: string;
  category: "Management" | "Government";
  year: number;
  calendarId: string;
  editions: number[];
  options: 4 | 5;
  minutes: number;
  correct: number;
  wrong: number;
  reviewed: string;
  officialUrl: string;
  sourceUrl: string;
  notice: string;
  sections: { slug: string; name: string; count: number; aliases: string[]; topics: string[] }[];
};

export const PRACTICE_EXAMS: PracticeExam[] = [
  {
    slug: "cmat", name: "CMAT", category: "Management", year: 2027, calendarId: "cmat-2027",
    editions: [2022, 2023, 2024, 2025, 2026, 2027], options: 4, minutes: 180, correct: 4, wrong: -1,
    reviewed: "2026-12-21", officialUrl: "https://cmat.nta.nic.in/",
    sourceUrl: "https://nta.gov.in/uploads/CMAT_FAQ_40c59cb9ba.pdf",
    notice: "100 questions across five sections. A shared 180-minute clock; +4 for a correct answer, −1 for an incorrect answer and 0 for a blank answer. Historical papers use their own year and shift. Raw practice scores are not NTA percentiles.",
    sections: [
      { slug: "quantitative-techniques-data-interpretation", name: "Quantitative Techniques & Data Interpretation", count: 20, aliases: ["qt", "qtdi", "quant", "Quantitative Techniques and Data Interpretation"], topics: ["Arithmetic", "Algebra and geometry", "Tables, graphs and data interpretation"] },
      { slug: "logical-reasoning", name: "Logical Reasoning", count: 20, aliases: ["lr", "reasoning"], topics: ["Arrangements and puzzles", "Syllogisms", "Arguments and logical deductions"] },
      { slug: "language-comprehension", name: "Language Comprehension", count: 20, aliases: ["lc", "verbal", "english"], topics: ["Reading comprehension", "Grammar and sentence correction", "Vocabulary and paragraph order"] },
      { slug: "general-awareness", name: "General Awareness", count: 20, aliases: ["ga", "gk"], topics: ["Indian history and geography", "Science and economy", "Current affairs with dated sources"] },
      { slug: "innovation-entrepreneurship", name: "Innovation & Entrepreneurship", count: 20, aliases: ["ie", "Innovation and Entrepreneurship"], topics: ["Business models", "Entrepreneurship and finance", "Innovation and intellectual property"] },
    ],
  },
  {
    slug: "mah-mba-cet", name: "MAH MBA CET", category: "Management", year: 2027, calendarId: "mah-mba-cet-2027",
    editions: [2022, 2023, 2024, 2025, 2026, 2027], options: 5, minutes: 120, correct: 1, wrong: 0,
    reviewed: "2026-12-21", officialUrl: "https://cetcell.mahacet.org/",
    sourceUrl: "https://cetcell.mahacet.org/wp-content/uploads/2026/11/Cet_2027_28.pdf",
    notice: "The published 2027 syllabus specifies 150 five-option questions in 120 minutes, with +1 for a correct answer and no negative marking. Earlier 2022–2026 papers use 200 questions in 150 minutes. Check the final brochure for updates.",
    sections: [
      { slug: "logical-reasoning", name: "Logical Reasoning", count: 60, aliases: ["lr"], topics: ["Arrangements and grouping", "Coding and directions", "Syllogisms and critical reasoning"] },
      { slug: "abstract-reasoning", name: "Abstract Reasoning", count: 10, aliases: ["ar"], topics: ["Figure series", "Visual analogy", "Pattern completion"] },
      { slug: "quantitative-aptitude", name: "Quantitative Aptitude", count: 40, aliases: ["qa", "quant"], topics: ["Arithmetic", "Algebra and number properties", "Data interpretation and sufficiency"] },
      { slug: "verbal-ability-reading-comprehension", name: "Verbal Ability & Reading Comprehension", count: 40, aliases: ["varc", "verbal", "english", "Verbal Ability and Reading Comprehension"], topics: ["Reading comprehension", "Grammar and vocabulary", "Sentence completion and paragraph order"] },
    ],
  },
  {
    slug: "ssc-gd", name: "SSC GD", category: "Government", year: 2026, calendarId: "ssc-gd-2027",
    editions: [2023, 2024, 2025, 2026], options: 4, minutes: 60, correct: 2, wrong: -0.25,
    reviewed: "2026-12-21", officialUrl: "https://ssc.gov.in/",
    sourceUrl: "https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_CTGD_2026.pdf",
    notice: "English-medium CBE practice using the 2026 pattern: 80 questions, 60 minutes, +2/−0.25. The 2027 calendar window is tentative; its final notification and pattern are not assumed here. These mocks do not simulate PET/PST, medical tests, NCC bonus marks or shift normalization.",
    sections: [
      { slug: "general-intelligence-reasoning", name: "General Intelligence & Reasoning", count: 20, aliases: ["gir", "reasoning", "General Intelligence and Reasoning"], topics: ["Analogy and series", "Coding, directions and relationships", "Non-verbal reasoning"] },
      { slug: "general-knowledge-awareness", name: "General Knowledge & General Awareness", count: 20, aliases: ["gk", "ga", "General Knowledge and General Awareness"], topics: ["History, geography and polity", "Science", "Economy, sports and current affairs"] },
      { slug: "elementary-mathematics", name: "Elementary Mathematics", count: 20, aliases: ["maths", "math", "quant"], topics: ["Number systems", "Percentages, ratio and averages", "Time, work, distance and mensuration"] },
      { slug: "english", name: "English", count: 20, aliases: ["language", "English or Hindi"], topics: ["Grammar", "Vocabulary and usage", "Reading comprehension"] },
    ],
  },
];

export function practiceExam(slug: string) { return PRACTICE_EXAMS.find(exam => exam.slug === slug); }

export const BANK_EXAMS = [
  { slug: "snap", name: "SNAP", options: 4 },
  { slug: "xat", name: "XAT", options: 5 },
  ...PRACTICE_EXAMS.map(({ slug, name, options }) => ({ slug, name, options })),
];

export function practiceEdition(slug: string, year: number) {
  const profile = practiceExam(slug);
  if (!profile || !profile.editions.includes(year)) return undefined;
  const legacyCet = slug === "mah-mba-cet" && year <= 2026;
  return {
    ...profile, year, minutes: legacyCet ? 150 : profile.minutes,
    sections: profile.sections.map((section, i) => ({ ...section, count: legacyCet ? [75, 25, 50, 50][i] : section.count })),
  };
}

const sectionKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
export function normalizePracticeSections(rows: ParsedQuestion[], slug: string) {
  const profile = practiceExam(slug);
  if (!profile) throw new Error("This exam does not have a supported practice profile.");
  const counters = new Map<string, number>();
  return rows.map(row => {
    const section = profile.sections.find(section => [section.slug, section.name, ...section.aliases].some(alias => sectionKey(alias) === sectionKey(row.section_name)));
    if (!section) throw new Error(`Unknown ${profile.name} section: ${row.section_name}. Use ${profile.sections.map(section => section.name).join("; ")}.`);
    if (row.options.length !== profile.options) throw new Error(`${profile.name} questions require ${profile.options} distinct options.`);
    if (row.stem.includes("[[xat-award:")) throw new Error("XAT full-credit markers cannot be used for this exam.");
    const position = (counters.get(section.slug) ?? 0) + 1;
    counters.set(section.slug, position);
    return { ...row, section_slug: section.slug, section_name: section.name, position };
  });
}

export function validatePracticePaper(rows: ParsedQuestion[], slug: string, kind: string, year: number, minutes: number, correct: number, wrong: number) {
  const profile = practiceEdition(slug, year);
  if (!profile) throw new Error("Choose a supported pattern year for this exam.");
  if (correct !== profile.correct || wrong !== profile.wrong) throw new Error(`${profile.name} uses +${profile.correct}/${profile.wrong} marking.`);
  const normalized = normalizePracticeSections(rows, slug);
  if (!normalized.length || normalized.length > 500 || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) throw new Error("Use 1–500 questions and a valid duration.");
  if (["full_length", "pyq"].includes(kind)) {
    if (minutes !== profile.minutes) throw new Error(`${profile.name} ${year} requires ${profile.minutes} minutes.`);
    for (const section of profile.sections) {
      if (normalized.filter(row => row.section_slug === section.slug).length !== section.count) throw new Error(`${profile.name} ${year} requires ${section.count} ${section.name} questions.`);
    }
  } else if (kind === "sectional_sprint") {
    if (new Set(normalized.map(row => row.section_slug)).size !== 1) throw new Error("A sectional paper must contain exactly one section.");
  } else if (kind !== "daily_practice") throw new Error("Choose a supported mock type.");
  return normalized;
}
