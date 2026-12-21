import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as crypto from 'node:crypto';

function load(path,modules={},globals={}){
 const exports={};const {outputText}=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 runInNewContext(outputText,{exports,require:n=>{if(!(n in modules))throw Error(n);return modules[n];},Buffer,File,FormData,TextDecoder,crypto,URL,Headers,Response,...globals});return exports;
}
const parser=load('../lib/question-bank-parse.ts'),profiles=load('../lib/exam-profiles.ts'),practice=load('../lib/practice-exams.ts');
const owner='99000000-0000-4000-8000-000000000012',reference='99000000-0000-4000-8000-000000000777';
function form(extra={}){const f=new FormData();for(const [key,value]of Object.entries({upload_id:reference,exam_slug:'snap',mock_type:'daily_practice',difficulty:'easy',...extra}))f.set(key,value);f.set('file',new File(['section,question,option_a,option_b,option_c,option_d,answer\nGeneral English,Choose Alpha.,Alpha,Beta,Gamma,Delta,A\n'],'fixture.csv',{type:'text/csv'}));return f;}
function fixture(){
 const banks=new Map(),objects=new Map(),writes={banks:0,objects:0};let insertFailure=false,lostInsert=false,queryFailure=false;
 const storage={upload:async(path,bytes)=>{if(objects.has(path))return {error:{statusCode:'409'}};objects.set(path,Buffer.from(bytes));writes.objects++;return {error:null};},download:async path=>({data:objects.has(path)?new Blob([objects.get(path)]):null})};
 const client={storage:{from:()=>storage},from:()=>({select:()=>({eq:(_key,id)=>({maybeSingle:async()=>({data:banks.get(id)||null,error:queryFailure?{message:'Unavailable'}:null})})}),insert:async data=>{if(insertFailure)return {error:{code:'XX000'}};banks.set(data.id,data);writes.banks++;return {error:lostInsert?{message:'Response lost'}:null};}})};
 const api=load('../lib/question-bank-upload.ts',{'server-only':{},'node:crypto':crypto,'@/lib/supabase/server':{getUser:async()=>({data:{user:{id:owner}}}),createClient:async()=>client},'@/lib/exam':{UUID:/^[0-9a-f-]{36}$/},'@/lib/question-bank-parse':parser,'@/lib/exam-profiles':profiles,'@/lib/practice-exams':practice});
 return {api,banks,objects,writes,insertFailure:v=>{insertFailure=v;},lostInsert:v=>{lostInsert=v;},queryFailure:v=>{queryFailure=v;}};
}
test('private CSV upload is idempotent and never publishes a mock',async()=>{
 const f=fixture();assert.equal((await f.api.saveQuestionBankFile(form())).ok,true);assert.equal((await f.api.saveQuestionBankFile(form())).ok,true);
 assert.equal(f.banks.size,1);assert.equal(f.objects.size,1);assert.deepEqual(f.writes,{banks:1,objects:1});
 const bank=f.banks.get(reference);assert.equal(bank.status,'parsed');assert.equal(bank.uploaded_by,owner);assert.equal(bank.question_count,1);assert.equal(bank.parsed_sections[0].correct_index,0);assert.equal(bank.imported_test_id,undefined);
});
test('the same request ID cannot overwrite a changed file or different metadata',async()=>{
 const f=fixture();await f.api.saveQuestionBankFile(form());const changed=form({difficulty:'hard'});assert.equal((await f.api.saveQuestionBankFile(changed)).ok,false);
 assert.equal(f.banks.get(reference).difficulty,'easy');assert.deepEqual(f.writes,{banks:1,objects:1});
});
test('a committed insert with a lost response is confirmed without deleting its CSV',async()=>{
 const f=fixture();f.lostInsert(true);assert.equal((await f.api.saveQuestionBankFile(form())).ok,true);assert.equal(f.objects.size,1);assert.equal(f.banks.size,1);
});
test('an unconfirmed insert can resume from verified private bytes on retry',async()=>{
 const f=fixture();f.insertFailure(true);assert.equal((await f.api.saveQuestionBankFile(form())).unconfirmed,true);assert.equal(f.banks.size,0);assert.equal(f.objects.size,1);
 f.insertFailure(false);assert.equal((await f.api.saveQuestionBankFile(form())).ok,true);assert.deepEqual(f.writes,{banks:1,objects:1});
});
test('invalid CSV content is rejected before storage writes',async()=>{
 const f=fixture(),input=form();input.set('file',new File(['question,answer\nMissing options,A'],'invalid.csv',{type:'text/csv'}));assert.equal((await f.api.saveQuestionBankFile(input)).ok,false);assert.deepEqual(f.writes,{banks:0,objects:0});
});
test('a lookup outage preserves the unconfirmed request instead of starting a new upload',async()=>{
 const f=fixture();f.queryFailure(true);assert.equal((await f.api.saveQuestionBankFile(form())).unconfirmed,true);assert.deepEqual(f.writes,{banks:0,objects:0});
 f.queryFailure(false);assert.equal((await f.api.saveQuestionBankFile(form())).ok,true);assert.deepEqual(f.writes,{banks:1,objects:1});
});
test('upload API enforces origin, admin MFA, bounded bodies and owner-only recovery',async()=>{
 let denied=403,saves=0,filters=[];const client={from:()=>({select:()=>{const q={eq:(key,value)=>{filters.push([key,value]);return q;},maybeSingle:async()=>({data:{id:reference,question_count:1},error:null})};return q;}})};
 const api=load('../app/api/admin/question-banks/upload/route.ts',{'next/server':{NextResponse:{json:(v,o)=>Response.json(v,o)}},'@/lib/admin-access':{adminAccess:async()=>denied},'@/lib/supabase/server':{getUser:async()=>({data:{user:{id:owner}}}),createClient:async()=>client},'@/lib/security/csp':{mutationIsSameOrigin:origin=>origin==='https://example.invalid'},'@/lib/exam':{UUID:/^[0-9a-f-]{36}$/},'@/lib/question-bank-upload':{MAX_BANK_BYTES:3*1024*1024,saveQuestionBankFile:async()=>{saves++;return {ok:true,bankId:reference};},savedBankResult:(id,count)=>({ok:true,bankId:id,count})}});
 const request=(options={})=>{const req=new Request('https://example.invalid/api/admin/question-banks/upload',{method:'POST',headers:{origin:'https://example.invalid',...options.headers},body:options.body??form()});return req;};
 assert.equal((await api.POST(request({headers:{origin:'https://cross.invalid'}}))).status,403);assert.equal((await api.POST(request())).status,403);assert.equal(saves,0);
 denied=null;assert.equal((await api.POST(request({headers:{'content-length':String(4*1024*1024)}}))).status,413);
 assert.equal((await api.POST(request({body:'not multipart'}))).status,400);
 assert.equal((await api.POST(request())).status,200);assert.equal(saves,1);
 // Missing Content-Length cannot bypass the streaming limit.
 assert.equal((await api.POST(request({body:new Uint8Array(4*1024*1024),headers:{'content-type':'multipart/form-data; boundary=x'}}))).status,413);assert.equal(saves,1);
 const read={nextUrl:new URL('https://example.invalid/api/admin/question-banks/upload?id='+reference)};
 const result=await api.GET(read);assert.equal(result.status,200);assert.match(result.headers.get('cache-control'),/no-store/);assert.ok(filters.some(([key,value])=>key==='uploaded_by'&&value===owner));
 denied=401;assert.equal((await api.GET(read)).status,401);
});
