import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";
import ts from "typescript";

function load(file) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  runInThisContext(`(function(exports) { ${outputText}\n })`, { filename: file })(exports);
  return exports;
}
const { safeNext, secondsLeft, synchronizedDeadline, validProgress } = load("../lib/exam.ts");
const { ProgressQueue } = load("../lib/progress.ts");
const { expectedMark, sectionStyle } = load("../lib/presentation.ts");
const id = "00000000-0000-4000-8000-000000000001";
const row = (selected_index) => ({ question_id: id, selected_index, marked: false, visited: true });

test("server clock synchronization deducts request time and ignores the local wall clock",()=>{
 const deadline=synchronizedDeadline('2026-12-09T00:00:00Z','2026-12-09T00:01:00Z',1000,5000);
 assert.equal(deadline,61000);assert.equal(secondsLeft(deadline,5000),56);
 assert.equal(synchronizedDeadline('2026-12-09T00:01:00Z','2026-12-09T00:00:00Z',1000,5000),5000);
 assert.throws(()=>synchronizedDeadline('invalid','invalid',0,1));
});

test("guessing expectations use both the reward and the penalty", () => {
  assert.equal(expectedMark(4, 1, -0.25), 0.0625);
  assert.ok(Math.abs(expectedMark(3, 1, -0.25) - 1 / 6) < 1e-10);
  assert.equal(expectedMark(2, 1, -0.25), 0.375);
  assert.equal(expectedMark(4, 2, -1), -0.25);
});
test("section colors follow the reference's English, reasoning, quant and ethics palette", () => {
  for (const [slug,color] of [["english","ge"],["reasoning","lr"],["quant","qa"],["ethics","em"]])
    assert.equal(sectionStyle(slug).color,color);
});

test("login accepts internal routes and retains their query", () => {
  assert.equal(safeNext("/tests/snap-mock-1?resume=1"), "/tests/snap-mock-1?resume=1");
});
test("login rejects external, script, backslash and control-character destinations", () => {
  for (const value of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/\nevil.example"])
    assert.equal(safeNext(value), "/dashboard");
});
test("timer calculates elapsed time after a long pause and clamps expiry", () => {
  assert.equal(secondsLeft(60000, 0), 60);
  assert.equal(secondsLeft(60000, 35999), 25);
  assert.equal(secondsLeft(60000, 61000), 0);
});
test("progress rejects invalid option indexes, identifiers and boolean fields", () => {
  assert.equal(validProgress([row(null), row(3), row(4)]), true);
  for (const invalid of [[row(-1)], [row(5)], [row(1.2)], [{ ...row(1), question_id: "bad" }], [{ ...row(1), marked: "false" }], Array(501).fill(row(0)), null])
    assert.equal(validProgress(invalid), false);
});
test("rapid edits are serialized and the last answer wins", async () => {
  let release;
  const batches = [];
  let active = 0;
  let maxActive = 0;
  const queue = new ProgressQueue(async (batch) => {
    active++;
    maxActive = Math.max(maxActive, active);
    batches.push(batch);
    if (batches.length === 1) await new Promise((resolve) => { release = resolve; });
    active--;
  });
  queue.put(row(0));
  const first = queue.flush();
  queue.put(row(2));
  const second = queue.flush();
  release();
  await Promise.all([first, second]);
  assert.equal(maxActive, 1);
  assert.equal(batches.length, 2);
  assert.equal(batches[1].rows[0].selected_index, 2);
  assert.equal(queue.dirty, false);
});
test("failed saves retain the pending answers for a successful retry", async () => {
  let fail = true;
  const queue = new ProgressQueue(async () => { if (fail) throw new Error("offline"); });
  queue.put(row(1));
  await assert.rejects(queue.flush(), /offline/);
  assert.equal(queue.dirty, true);
  assert.equal(queue.snapshot().rows[0].selected_index, 1);
  fail = false;
  await queue.flush();
  assert.equal(queue.dirty, false);
});
test("metadata survives retries and visits do not clear selected answers", async () => {
  const batches = [];
  const queue = new ProgressQueue(async (batch) => { batches.push(batch); }, 2, id);
  queue.put({ ...row(3), marked: true });
  queue.metadata(5, id);
  await queue.flush();
  assert.equal(batches[0].tabs, 5);
  assert.equal(batches[0].lastQuestionId, id);
  assert.equal(batches[0].rows[0].selected_index, 3);
  assert.equal(batches[0].rows[0].marked, true);
});
test("time is sent as a delta so an in-flight save cannot double count", async () => {
  let release;
  const batches = [];
  const queue = new ProgressQueue(async (batch) => {
    batches.push(batch);
    if (batches.length === 1) await new Promise((resolve) => { release = resolve; });
  });
  queue.put({ ...row(1), time_ms: 4000 });
  const first = queue.flush();
  queue.put({ ...row(1), time_ms: 6000 });
  release();
  await first;
  await queue.flush();
  assert.equal(batches[0].rows[0].time_ms, 4000);
  assert.equal(batches[1].rows[0].time_ms, 6000);
  assert.equal(queue.dirty, false);
});
