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
const { targetSeconds, whatIfSkipWrong, marksPerMinute, formatDuration, timeSinks } =
  load("../lib/analytics.ts");

test("target time is the section clock split across its questions", () => {
  assert.equal(targetSeconds(3600, 60), 60);
  assert.equal(targetSeconds(600, 10), 60);
  assert.equal(targetSeconds(60, 0), 0);
});

test("what-if keeps the marks lost to wrong answers and reports the gain", () => {
  assert.deepEqual(whatIfSkipWrong(10, 4, -0.25), { score: 11, delta: 1 });
  assert.deepEqual(whatIfSkipWrong(42, 0, -0.25), { score: 42, delta: 0 });
  assert.deepEqual(whatIfSkipWrong(0, 2, -1), { score: 2, delta: 2 });
});

test("marks per minute survives a zero-time section", () => {
  assert.equal(marksPerMinute(12, 600), 1.2);
  assert.equal(marksPerMinute(5, 0), 0);
});

test("durations read like a stopwatch", () => {
  assert.equal(formatDuration(48), "48s");
  assert.equal(formatDuration(64), "1m 04s");
  assert.equal(formatDuration(0), "0s");
});

test("time sinks rank the slowest questions and drop untimed ones", () => {
  const items = [
    { number: 1, seconds: 30, outcome: "correct" },
    { number: 2, seconds: 90, outcome: "wrong" },
    { number: 3, seconds: 0, outcome: "skipped" },
    { number: 4, seconds: 60, outcome: "skipped" },
  ];
  assert.deepEqual(
    timeSinks(items, 2).map((i) => i.number),
    [2, 4],
  );
});
