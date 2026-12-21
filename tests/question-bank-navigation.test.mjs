import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function client(fetch){const exports={};const {outputText}=ts.transpileModule(readFileSync(new URL('../lib/question-bank-upload-client.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});runInNewContext(outputText,{exports,fetch,AbortSignal});return exports;}
const form=()=>{const data=new FormData();data.set('upload_id','99000000-0000-4000-8000-000000000777');return data;};
test('upload acknowledgement does not await or request page rendering',async()=>{
 const calls=[];const api=client(async(url,options)=>{calls.push({url,options});return Response.json({ok:true,bankId:'saved'});});
 assert.equal((await api.sendBankUpload(form())).bankId,'saved');assert.equal(calls.length,1);assert.equal(calls[0].options.method,'POST');assert.ok(calls[0].options.signal instanceof AbortSignal);
});
test('lost upload response is recovered by status without a second write',async()=>{
 const calls=[];const api=client(async(url,options)=>{calls.push(options.method||'GET');if(options.method==='POST')throw Error('Connection lost after save');return Response.json({ok:true,bankId:'saved'});});
 assert.equal((await api.sendBankUpload(form())).ok,true);assert.deepEqual(calls,['POST','GET']);
});
test('unconfirmed server errors check for a committed bank before asking to retry',async()=>{
 const calls=[];const api=client(async(url,options)=>{calls.push(options.method||'GET');return options.method==='POST'?Response.json({ok:false,unconfirmed:true},{status:503}):Response.json({ok:true,bankId:'saved'});});
 assert.equal((await api.sendBankUpload(form())).bankId,'saved');assert.deepEqual(calls,['POST','GET']);
});
test('offline uploads stop pending and retain an unconfirmed outcome',async()=>{
 let calls=0;const api=client(async()=>{calls++;throw Object.assign(Error('offline'),{name:'TimeoutError'});});
 const result=await api.sendBankUpload(form());assert.equal(result.ok,false);assert.equal(result.unconfirmed,true);assert.equal(calls,2);
});
test('validation errors return directly while malformed responses remain unconfirmed',async()=>{
 let calls=0;const api=client(async()=>{calls++;return Response.json({ok:false,error:'Choose a CSV file.'},{status:400});});
 assert.equal((await api.sendBankUpload(form())).error,'Choose a CSV file.');assert.equal(calls,1);
 const malformed=client(async()=>new Response('<html>unavailable</html>',{status:502}));assert.equal((await malformed.sendBankUpload(form())).unconfirmed,true);
});
