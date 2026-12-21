import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {PassThrough} from 'node:stream';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import {renderToPipeableStream,renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
function load(file,modules){const exports={};const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},console,URLSearchParams});return exports;}
const paper={id:'paper',exam_id:'snap',name:'SNAP Paper',slug:'snap-paper',status:'live',kind:'full',difficulty:'medium',total_questions:60,duration_minutes:60};
test('exam page returns its public content while scoped private history is still pending',async()=>{
 const pending=new Promise(()=>{});let requested;
 const api=load('../app/exams/[slug]/page.tsx',{'@/lib/exam-collections':load('../lib/exam-collections.ts',{}),'@/lib/practice-exams':{practiceExam:()=>undefined},'react/jsx-runtime':jsx,'next/link':{default:()=>null},'next/navigation':{notFound:()=>{throw Error('missing');}},'@/components/ExamPattern':{ExamPattern:()=>null},'@/components/TestTable':{default:'test-table'},'@/lib/queries':{getExam:async()=>({id:'snap',name:'SNAP',status:'live'}),getTestsForExam:async()=>[paper],getSections:async()=>[],getAttemptsForUser:ids=>{requested=ids;return pending;}}});
 const result=await api.default({params:Promise.resolve({slug:'snap'}),searchParams:Promise.resolve({})});
 assert.ok(result);assert.deepEqual(Array.from(requested),['paper']);
});
test('papers stream before progress resolves and Resume is restored when it arrives',async()=>{
 let resolve;const progress=new Promise(done=>{resolve=done;});
 const {default:Table}=load('../components/TestTable.tsx',{'react/jsx-runtime':jsx,react:React,'next/link':{default:({href,children})=>React.createElement('a',{href},children)},'@/components/StudioIcon':{default:()=>null},'@/lib/guest-access':{GUEST_MOCK_SLUG:'snap-mock-1'},'@/lib/mock-types':load('../lib/mock-types.ts',{})});
 const output=new PassThrough();let html='';output.on('data',chunk=>{html+=chunk;});
 const finished=new Promise((done,reject)=>{output.on('end',done);output.on('error',reject);});
 await new Promise((ready,reject)=>{const renderer=renderToPipeableStream(React.createElement(Table,{tests:[paper],progress}),{onShellReady(){renderer.pipe(output);ready();},onError:reject});});
 assert.match(html,/SNAP Paper/);assert.match(html,/Difficulty/);assert.match(html,/Checking saved progress/);assert.doesNotMatch(html,/Resume/);
 resolve([{id:'active-attempt',test_id:'paper',status:'in_progress',score:null}]);
 await finished;assert.match(html,/Resume/);assert.match(html,/\/exam\/take\/active-attempt/);
});

test('exam picker carries the format and search into the selected exam',async()=>{
 const modules={'react/jsx-runtime':jsx,'next/link':{default:({href,children})=>React.createElement('a',{href},children)},'@/lib/public-routes':load('../lib/public-routes.ts',{}),'@/lib/mock-types':load('../lib/mock-types.ts',{}),'@/lib/seo':{publicMetadata:()=>({})},'@/lib/queries':{getExams:async()=>([{id:'snap',slug:'snap',name:'SNAP',status:'live'}])}};
 const {default:Page}=load('../app/exams/page.tsx',modules);
 const render=async filters=>renderToStaticMarkup(await Page({searchParams:Promise.resolve(filters)}));
 assert.match(await render({type:'sprint',q:' Ethics & Values '}),/href="\/snap-mock-test\?type=sprint&amp;q=Ethics\+%26\+Values"/);
 assert.match(await render({type:['sprint','pyq'],q:'  '}),/href="\/snap-mock-test"/);
});

test('catalogue distinguishes guest access and explains missing PYQs',()=>{
 const {default:Table}=load('../components/TestTable.tsx',{'react/jsx-runtime':jsx,react:React,'next/link':{default:({href,children,...props})=>React.createElement('a',{href,...props},children)},'@/components/StudioIcon':{default:()=>null},'@/lib/guest-access':{GUEST_MOCK_SLUG:'snap-mock-1'},'@/lib/mock-types':load('../lib/mock-types.ts',{})});
 const items=[{...paper,name:'Guest mock',slug:'snap-mock-1'},{...paper,id:'other',name:'Sectional',kind:'sprint'}];
 const html=renderToStaticMarkup(React.createElement(Table,{tests:items}));
 assert.match(html,/Try as guest: Guest mock/);
 assert.match(html,/Free account required/);
 assert.match(html,/Start mock: Sectional/);
 const empty=renderToStaticMarkup(React.createElement(Table,{tests:items,initialKind:'pyq'}));
 assert.match(empty,/No previous-year papers yet/);
 assert.match(empty,/Browse available papers/);
});

test('dashboard still renders Resume when the rankings query fails',async()=>{
 const makePage=rpc=>load('../app/dashboard/page.tsx',{'@/lib/analytics':load('../lib/analytics.ts',{}),'react/jsx-runtime':jsx,'next/link':{default:({href,children})=>React.createElement('a',{href},children)},'next/navigation':{redirect:()=>{throw Error('Unexpected redirect');}},'@/lib/supabase/server':{createClient:async()=>({rpc}),getUser:async()=>({data:{user:{email:'qa@example.invalid'}}})},'@/components/Pagination':{default:()=>null},'@/lib/pagination':{pageCount:()=>1},'@/lib/dashboard-data':{getDashboardData:async()=>({page:1,total:1,attempts:[{id:'resume-fixture',status:'in_progress',deadline_at:'2099-01-01',started_at:'2026-12-10',tests:{name:'Fixture mock'}}],overview:{completed:0,best:null,correct:0,wrong:0,total:0,active:{id:'resume-fixture',deadline_at:'2099-01-01',tests:{name:'Fixture mock'}}}})}}).default;
 for(const rpc of [async()=>({data:null,error:{message:'Unavailable'}}),async()=>{throw Error('Unavailable');}]){
  const html=renderToStaticMarkup(await makePage(rpc)({searchParams:Promise.resolve({})}));
  assert.match(html,/Resume attempt/);
  assert.match(html,/\/exam\/take\/resume-fixture/);
 }
});
