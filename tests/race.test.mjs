import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import ts from "typescript";
const {outputText}=ts.transpileModule(readFileSync(new URL("../lib/race.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const exports={};runInNewContext(outputText,{exports});
const {progressAt,biggestPaceLoss}=exports;
test("ghost counts follow elapsed time, including answer clears and saves at the same instant",()=>{
  const points=[[0,0],[1000,1],[1000,2],[3000,1],[5000,2]];
  assert.equal(progressAt(points,0),0);
  assert.equal(progressAt(points,999),0);
  assert.equal(progressAt(points,1000),2);
  assert.equal(progressAt(points,4000),1);
  assert.equal(progressAt(points,999999),2);
  assert.equal(progressAt([],5000),0);
});
test("replay finds the five-minute window where the pace gap grows most",()=>{
  const yours=[[0,0],[60000,1],[120000,2],[600000,3]];
  const ghost=[[0,0],[60000,1],[120000,2],[180000,4],[240000,6],[300000,8],[600000,8]];
  const loss=biggestPaceLoss(yours,ghost,600000);
  assert.equal(loss.endMs-loss.startMs,300000);
  assert.equal(loss.lost,6);
  assert.equal(loss.ghostGain-loss.yourGain,loss.lost);
});
test("a student who keeps pace does not get an invented failure window",()=>{
  assert.equal(biggestPaceLoss([[0,0],[60000,3]],[[0,0],[60000,2]],60000),null);
  assert.equal(biggestPaceLoss([[0,0]],[[0,0]],0),null);
});
test("short attempts replay their actual duration rather than padding to five minutes",()=>{
  const loss=biggestPaceLoss([[0,0],[60000,1]],[[0,0],[60000,2]],90000);
  assert.equal(loss.startMs,0);assert.equal(loss.endMs,90000);assert.equal(loss.lost,1);
});
