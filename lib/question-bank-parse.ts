// Turns a question-bank document into the row shape the admin upload RPC accepts.
// CSV imports reject incomplete records so a successful upload cannot silently lose questions.

export type ParsedQuestion = {
  section_slug: string;
  section_name: string;
  position: number;
  stem: string;
  options: string[];
  correct_index: number;
  difficulty: "easy" | "medium" | "hard";
  topic?: string;
  main_category?: string;
  sub_topic?: string;
  explanation?: string;
};

export type ParsedBank = {
  sections: ParsedQuestion[];
  count: number;
  sectionCount: number;
};

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "general";

const clean = (value: string) => value.replace(/\s+/g, " ").trim();

const ANSWER_LETTER: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, e: 4 };

function answerIndex(raw: string, zeroBased = false): number | null {
  const value = raw.trim().toLowerCase();
  if (zeroBased) return /^[0-4]$/.test(value) ? Number(value) : null;
  if (value in ANSWER_LETTER) return ANSWER_LETTER[value];
  if (/^[1-5]$/.test(value)) return Number(value) - 1;
  return null;
}

function difficultyOf(raw: string | undefined): "easy" | "medium" | "hard" {
  const value = (raw ?? "").trim().toLowerCase();
  return value === "easy" || value === "hard" ? value : "medium";
}

/* ------------------------------------------------------------------ CSV ---- */

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  if(quoted)throw new Error("The CSV has an unclosed quoted field.");
  return rows.filter((r) => r.some((c) => c.trim().length));
}

const norm = (value: string) =>
  value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const OPTION_HEADERS = /^(?:option\s*)?([abcde]|[1-5])$/;

function findColumn(headers: string[], candidates: string[]): number {
  const normalized = candidates.map(norm);
  return headers.findIndex((h) => normalized.includes(h));
}

export function parseCsvBank(text: string): ParsedBank {
  const rows = csvRows(text);
  if (rows.length < 2) throw new Error("The CSV needs a header row and at least one question row.");
  const headers = rows[0].map(norm);

  const stemCol = findColumn(headers, ["question", "stem", "question text", "question stem"]);
  const sectionCol = findColumn(headers, [
    "section", "section name", "section_name", "subject", "category",
    "section_category", "cat", "cat_name", "category_name", "area", "stream",
  ]);
  const topicCol = findColumn(headers, [
    "topic", "sub_topic", "subtopic", "main_category", "sub-category",
    "sub category", "question_topic", "theme",
  ]);
  const answerCol = findColumn(headers, ["answer", "correct answer", "correct option", "correct index", "key", "ans"]);
  const subTopicCol = findColumn(headers, ["sub_topic", "subtopic", "sub category"]);
  const mainCategoryCol = findColumn(headers, ["main_category"]);
  const explanationCol = findColumn(headers, ["explanation", "solution", "reason"]);
  const difficultyCol = findColumn(headers, ["difficulty", "level"]);

  const optionCols: number[] = [-1, -1, -1, -1, -1];
  headers.forEach((header, index) => {
    const match = header.match(OPTION_HEADERS);
    if (!match) return;
    const key = match[1];
    const slot = key in ANSWER_LETTER ? ANSWER_LETTER[key] : Number(key) - 1;
    if (slot >= 0 && slot < 5 && optionCols[slot] === -1) optionCols[slot] = index;
  });

  if (stemCol === -1) throw new Error("Add a 'question' or 'stem' column to the CSV header.");
  if (answerCol === -1) throw new Error("Add an 'answer' column to the CSV header.");
  if (optionCols.slice(0,4).some((c) => c === -1)) {
    throw new Error("Add four option columns (option_a, option_b, option_c, option_d).");
  }

  if (optionCols[4] === -1) optionCols.pop();
  const counters = new Map<string, number>();
  const questions: ParsedQuestion[] = [];
  const invalid: number[] = [];

  for (const [index,row] of rows.slice(1).entries()) {
    const stem = clean(row[stemCol] ?? "");
    if (!stem) {invalid.push(index+2);continue;}
    const options = optionCols.map((col) => clean(row[col] ?? ""));
    if (options.some((option) => !option) || new Set(options).size !== options.length) {invalid.push(index+2);continue;}
    // Reserved historical grading, not an invented correct answer. The server
    // ignores this storage key when the full-credit marker is present.
    const fullCredit = (row[answerCol] ?? "").trim().toUpperCase() === "FULL_CREDIT";
    const awardedStem = stem.includes("[[xat-award:2023]]");
    if (fullCredit !== awardedStem) {invalid.push(index+2);continue;}
    const correct = fullCredit ? 0 : answerIndex(row[answerCol] ?? "", headers[answerCol] === "correct index");
    if (correct === null || correct >= options.length) {invalid.push(index+2);continue;}
    const sectionName = clean(row[sectionCol] ?? "") || "General";
    const topicName = topicCol >= 0 ? clean(row[topicCol] ?? "") : undefined;
    const position = (counters.get(sectionName) ?? 0) + 1;
    counters.set(sectionName, position);
    questions.push({
      section_slug: slug(sectionName),
      section_name: sectionName,
      position,
      stem,
      options,
      correct_index: correct,
      difficulty: difficultyOf(row[difficultyCol]),
      topic: topicName || undefined,
      main_category: clean(row[mainCategoryCol] ?? "") || sectionName,
      sub_topic: clean(row[subTopicCol] ?? "") || topicName || undefined,
      explanation: explanationCol >= 0 ? clean(row[explanationCol] ?? "") || undefined : undefined,
    });
  }

  if (!questions.length) throw new Error("No complete questions found. Each row needs a stem, four or five options and an answer.");
  if(invalid.length)throw new Error(`Check CSV records ${invalid.slice(0,10).join(", ")}. Each needs a question, four or five distinct options and a valid answer. Use A–E or 1–5 for answer; 0–4 for correct_index. No questions were imported.`);
  return { sections: questions, count: questions.length, sectionCount: new Set(questions.map((q) => q.section_slug)).size };
}

/* ----------------------------------------------------------------- text ---- */

const QUESTION_START = /^\s*(?:q(?:uestion)?\s*\.?\s*)?(\d{1,3})\s*[.)]\s+(.*)$/i;
const OPTION_LINE = /^\s*[\(\[]?([a-dA-D])[\)\].:\-]\s*(.+)$/;
const ANSWER_LINE = /^\s*(?:ans(?:wer)?|correct\s*(?:answer|option|choice)?|key)\s*[:\-.]?\s*(?:option\s*)?[\(\[]?([a-dA-D1-4])[\)\]]?\s*$/i;
const SECTION_LINE = /^\s*(?:section|part)\s*[:\-]?\s*(.+)$/i;
const EXPLANATION_LINE = /^\s*(?:explanation|solution|reason)\s*[:\-.]?\s*(.*)$/i;

type Block = { number: string; lines: string[] };

export function parseTextBank(text: string): ParsedBank {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: { section: string; block: Block }[] = [];
  let section = "General";
  let current: Block | null = null;

  for (const raw of lines) {
    const line = raw.trimEnd();
    const sectionMatch = line.match(SECTION_LINE);
    if (sectionMatch && !QUESTION_START.test(line)) {
      const name = clean(sectionMatch[1]);
      if (name.length > 1 && name.length < 80) {
        section = name;
        current = null;
        continue;
      }
    }
    const start = line.match(QUESTION_START);
    if (start) {
      current = { number: start[1], lines: [start[2]] };
      blocks.push({ section, block: current });
      continue;
    }
    if (current) current.lines.push(line);
  }

  const counters = new Map<string, number>();
  const questions: ParsedQuestion[] = [];

  for (const { section: sectionName, block } of blocks) {
    const stemParts: string[] = [];
    const options: string[] = [];
    let answer: number | null = null;
    let explanation: string | undefined;

    for (let i = 0; i < block.lines.length; i++) {
      const line = block.lines[i];
      if (!line.trim()) continue;
      const solved = line.match(ANSWER_LINE);
      if (solved) {
        answer = answerIndex(solved[1]);
        continue;
      }
      const explained = line.match(EXPLANATION_LINE);
      if (explained) {
        explanation = clean([explained[1], ...block.lines.slice(i + 1)].join(" "));
        break;
      }
      const option = line.match(OPTION_LINE);
      if (option && options.length < 4) {
        options.push(clean(option[2]));
        continue;
      }
      if (options.length === 0) stemParts.push(line.trim());
      else if (options.length < 4 && !answer) options[options.length - 1] += " " + clean(line);
    }

    // Some PDFs put all four options on one line: "A) one B) two C) three D) four".
    if (options.length < 4) {
      const joined = block.lines.join(" ");
      const inline = [...joined.matchAll(/[\(\[]?([a-dA-D])[\)\].:\-]\s*([^\(\[]+?)(?=\s*[\(\[]?[a-dA-D][\)\].:\-]|$)/g)]
        .map((m) => ({ letter: m[1].toLowerCase(), text: clean(m[2]) }))
        .filter((o) => o.text.length > 0);
      if (inline.length >= 4) {
        options.length = 0;
        for (const candidate of inline.slice(0, 4)) options.push(candidate.text);
      }
    }

    if (!stemParts.length || options.length !== 4 || answer === null) continue;
    if (new Set(options).size !== options.length) continue;

    const position = (counters.get(sectionName) ?? 0) + 1;
    counters.set(sectionName, position);
    questions.push({
      section_slug: slug(sectionName),
      section_name: sectionName,
      position,
      stem: clean(stemParts.join(" ")),
      options: options.slice(0, 4),
      correct_index: answer,
      difficulty: "medium",
      explanation,
    });
  }

  if (!questions.length) {
    throw new Error(
      "No questions could be read. Use numbered questions, four options and an Answer line, or upload a CSV.",
    );
  }
  return { sections: questions, count: questions.length, sectionCount: new Set(questions.map((q) => q.section_slug)).size };
}

export function parseQuestionBank(text: string, kind: "csv" | "text"): ParsedBank {
  return kind === "csv" ? parseCsvBank(text) : parseTextBank(text);
}
