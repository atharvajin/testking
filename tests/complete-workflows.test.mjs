import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInThisContext} from "node:vm";
import {test} from "node:test";
import ts from "typescript";
function load(file){const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});const exports={};runInThisContext(`(function(exports){${outputText}\n})`)(exports);return exports;}
const {draftSelection,confirmDraft}=load("../lib/answer-drafts.ts");
const {filterMocks}=load("../lib/mock-types.ts");
const {ProgressQueue}=load("../lib/progress.ts");
const id="96000000-0000-4000-8000-000000000001";
const row=(selected_index,time_ms=0)=>({question_id:id,selected_index,time_ms,marked:false,visited:true});
test("selecting and clearing a response stays a draft until explicitly confirmed",()=>{
 const saved={[id]:0},drafts={[id]:2,other:1};
 assert.equal(draftSelection(saved,drafts,id).pending,true);
 assert.equal(draftSelection(saved,drafts,id).value,2);
 assert.equal(saved[id],0);
 const confirmed=confirmDraft(saved,drafts,id);
 assert.equal(confirmed.saved[id],2);assert.equal(draftSelection(confirmed.saved,confirmed.drafts,id).pending,false);assert.equal(confirmed.drafts.other,1);
 const clear=confirmDraft(confirmed.saved,{[id]:null},id);assert.equal(clear.saved[id],null);
});
test("mock type and difficulty filters combine without mixing PYQs into full mocks",()=>{
 const papers=[{name:"SNAP PYQ 2024",kind:"pyq",difficulty:"hard"},{name:"SNAP full mock",kind:"full",difficulty:"easy"},{name:"English practice",kind:"sprint",difficulty:"hard"}];
 assert.equal(filterMocks(papers,"pyq","hard","snap").length,1);
 assert.equal(filterMocks(papers,"full","hard","").length,0);
 assert.equal(filterMocks(papers,"all","hard","").length,2);
});
test("an acknowledged-lost save retries the original batch before saving newer edits",async()=>{
 const receipts=new Set(),writes=[];let lose=true;
 const queue=new ProgressQueue(async batch=>{
   if(!receipts.has(batch.batchId)){receipts.add(batch.batchId);writes.push(batch);}
   if(lose){lose=false;throw Error("response lost");}
 });
 queue.put(row(0,4000));await assert.rejects(queue.flush(),/response lost/);
 const first=queue.backup().pending.batchId;
 queue.put(row(2,2000));await queue.flush();
 assert.equal(writes.length,2);assert.equal(writes[0].batchId,first);assert.equal(writes[1].rows[0].time_ms,2000);assert.equal(writes[1].rows[0].selected_index,2);assert.equal(queue.dirty,false);
});
test("reload restores a pending save with its original retry identity",async()=>{
 const queue=new ProgressQueue(async()=>{throw Error("offline");});queue.put(row(1,5000));await assert.rejects(queue.flush());
 const backup=JSON.parse(JSON.stringify(queue.backup()));const calls=[];
 const resumed=new ProgressQueue(async batch=>calls.push(batch),backup.tabs,backup.lastQuestionId);
 for(const item of backup.rows)resumed.put(item);resumed.restorePending(backup.pending);await resumed.flush();
 assert.equal(calls[0].batchId,backup.pending.batchId);assert.equal(calls.reduce((sum,batch)=>sum+batch.rows.reduce((n,item)=>n+(item.time_ms??0),0),0),5000);assert.equal(resumed.dirty,false);
});
