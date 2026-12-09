import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {PassThrough} from 'node:stream';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import {renderToPipeableStream} from 'react-dom/server';
import ts from 'typescript';
function load(file,modules){const exports={};const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},console});return exports;}
const paper={id:'paper',exam_id:'snap',name:'SNAP Paper',slug:'snap-paper',status:'live',kind:'full',difficulty:'medium',total_questions:60,duration_minutes:60};
test('exam page returns its public content while scoped private history is still pending',async()=>{
 const pending=new Promise(()=>{});let requested;
 const api=load('../app/exams/[slug]/page.tsx',{'react/jsx-runtime':jsx,'next/link':{default:()=>null},'next/navigation':{notFound:()=>{throw Error('missing');}},'@/components/ExamPattern':{ExamPattern:()=>null},'@/components/TestTable':{default:'test-table'},'@/lib/queries':{getExam:async()=>({id:'snap',name:'SNAP',status:'live'}),getTestsForExam:async()=>[paper],getSections:async()=>[],getAttemptsForUser:ids=>{requested=ids;return pending;}}});
 const result=await api.default({params:Promise.resolve({slug:'snap'}),searchParams:Promise.resolve({})});
 assert.ok(result);assert.deepEqual(Array.from(requested),['paper']);
});
test('papers stream before progress resolves and Resume is restored when it arrives',async()=>{
 let resolve;const progress=new Promise(done=>{resolve=done;});
 const {default:Table}=load('../components/TestTable.tsx',{'react/jsx-runtime':jsx,react:React,'next/link':{default:({href,children})=>React.createElement('a',{href},children)},'@/components/StudioIcon':{default:()=>null},'@/lib/mock-types':load('../lib/mock-types.ts',{})});
 const output=new PassThrough();let html='';output.on('data',chunk=>{html+=chunk;});
 const finished=new Promise((done,reject)=>{output.on('end',done);output.on('error',reject);});
 await new Promise((ready,reject)=>{const renderer=renderToPipeableStream(React.createElement(Table,{tests:[paper],progress}),{onShellReady(){renderer.pipe(output);ready();},onError:reject});});
 assert.match(html,/SNAP Paper/);assert.match(html,/Difficulty/);assert.match(html,/Checking saved progress/);assert.doesNotMatch(html,/Resume/);
 resolve([{id:'active-attempt',test_id:'paper',status:'in_progress',score:null}]);
 await finished;assert.match(html,/Resume/);assert.match(html,/\/exam\/take\/active-attempt/);
});
