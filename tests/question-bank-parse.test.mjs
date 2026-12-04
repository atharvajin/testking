import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";
import ts from "typescript";

function load(file) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  runInThisContext(`(function(exports) { ${outputText}\n })`, { filename: file })(exports);
  return exports;
}

const { parseCsvBank, parseTextBank } = load("../lib/question-bank-parse.ts");

test("CSV question banks map columns, answers and sections", () => {
  const csv = [
    "section,question,option_a,option_b,option_c,option_d,answer,difficulty",
    "Quant,What is 2 + 2?,3,4,5,6,B,easy",
    'English,"Choose the synonym of ""happy""",sad,glad,angry,tired,B,medium',
  ].join("\n");
  const bank = parseCsvBank(csv);
  assert.equal(bank.count, 2);
  assert.equal(bank.sectionCount, 2);
  assert.deepEqual(bank.sections[0].options, ["3", "4", "5", "6"]);
  assert.equal(bank.sections[0].correct_index, 1);
  assert.equal(bank.sections[0].difficulty, "easy");
  assert.equal(bank.sections[1].stem, 'Choose the synonym of "happy"');
  assert.equal(bank.sections[1].section_slug, "english");
});

test("text question banks read numbered questions, options and answers", () => {
  const text = [
    "SECTION: Quant",
    "1. What is 2 + 2?",
    "A) 3",
    "B) 4",
    "C) 5",
    "D) 6",
    "Answer: B",
    "Explanation: Basic addition.",
    "",
    "2. What is 3 x 3?",
    "A) 6",
    "B) 9",
    "C) 12",
    "D) 15",
    "Answer: B",
  ].join("\n");
  const bank = parseTextBank(text);
  assert.equal(bank.count, 2);
  assert.equal(bank.sections[0].correct_index, 1);
  assert.equal(bank.sections[0].explanation, "Basic addition.");
  assert.equal(bank.sections[1].position, 2);
  assert.equal(bank.sections[0].section_name, "Quant");
});

test("incomplete rows are skipped instead of crashing", () => {
  const csv = [
    "question,option_a,option_b,option_c,option_d,answer",
    "Only two options,2,3,,,A",
  ].join("\n");
  assert.throws(() => parseCsvBank(csv), /No complete questions/);
});
