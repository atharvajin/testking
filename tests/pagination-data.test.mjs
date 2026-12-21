import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(file,modules={}){const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});const exports={};runInNewContext(outputText,{exports,require:n=>{if(!(n in modules))throw Error(n);return modules[n];},console});return exports;}
const pages=load('../lib/pagination.ts');
test('page numbers reject malformed input and avoid unsafe offsets',()=>{
 for(const value of [-1,0,NaN,Infinity,'1.5','-1','99999999',{},['2']])assert.equal(pages.pageNumber(value),1);
 assert.equal(pages.pageNumber('3'),3);assert.equal(pages.pageCount(41),3);assert.equal(pages.pageCount(0),1);
});
function clientFixture(missing=false){
 const calls=[],history=Array.from({length:1205},(_,i)=>({id:String(i),score:1,correct_count:1,wrong_count:0,total_questions:3,status:'submitted'}));
 const client={rpc:async()=>missing?{error:{code:'PGRST202'}}:{data:{completed:1205,best:1,correct:1205,wrong:0,total:3615,active:null},error:null},from:table=>{
  const call={table,filters:[],range:null,columns:null};calls.push(call);
  const builder={select:columns=>{call.columns=columns;return builder;},eq:(...args)=>{call.filters.push(args);return builder;},or:()=>builder,order:()=>builder,limit:()=>builder,returns:()=>builder,maybeSingle:async()=>({data:null,error:null}),range:(start,end)=>{call.range=[start,end];return builder;},then:resolve=>{const rows=table==='question_banks'?history.slice(0,105):history;const [start,end]=call.range;return resolve({data:rows.slice(start,end+1),count:rows.length,error:null});}};return builder;
 }};return {client,calls};
}
test('Dashboard history is owner-filtered and paged, while totals cover all history',async()=>{
 const {client,calls}=clientFixture();const api=load('../lib/dashboard-data.ts',{'server-only':{},'@/lib/pagination':pages,'@/lib/supabase/server':{createClient:async()=>client}});
 const result=await api.getDashboardData('student-a',3);
 assert.equal(result.attempts.length,20);assert.equal(result.overview.completed,1205);assert.equal(result.total,1205);
 assert.deepEqual(calls[0].range,[40,59]);assert.ok(calls[0].filters.some(([key,value])=>key==='user_id'&&value==='student-a'));
});
test('missing staged aggregate preserves correct totals beyond provider row limits',async()=>{
 const {client,calls}=clientFixture(true);const api=load('../lib/dashboard-data.ts',{'server-only':{},'@/lib/pagination':pages,'@/lib/supabase/server':{createClient:async()=>client}});
 const result=await api.getDashboardData('student-a',1);
 assert.equal(result.overview.completed,1205);assert.equal(result.overview.total,3615);
 assert.equal(calls.filter(c=>c.columns==='score,correct_count,wrong_count,total_questions').length,3);
 assert.ok(calls.every(c=>c.filters.some(([key,value])=>key==='user_id'&&value==='student-a')));
});
test('question banks older than the first hundred remain reachable in bounded pages',async()=>{
 const {client,calls}=clientFixture();const api=load('../lib/question-bank-data.ts',{'server-only':{},'@/lib/pagination':pages,'@/lib/supabase/server':{createClient:async()=>client}});
 const result=await api.getQuestionBankPage('6');assert.equal(result.banks.length,5);assert.equal(result.total,105);assert.deepEqual(calls[0].range,[100,119]);assert.doesNotMatch(calls[0].columns,/\*/);
});
