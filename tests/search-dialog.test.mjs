import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(file,modules={},globals={}){const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:n=>modules[n],Date,console,...globals});return exports;}
const filtering=load('../lib/search-results.ts');
test('live search filters guide keywords, bounds results and treats typed punctuation as text',()=>{
 const entries=[{title:'XAT syllabus',href:'/xat-syllabus',description:'Exam topics',kind:'Guide',terms:'Reading comprehension'},{title:'SNAP Mock 1',href:'/tests/snap-mock-1',description:'Full mock',kind:'Mock'}];
 assert.equal(filtering.filterSearchResults('READING comprehension',entries)[0].href,'/xat-syllabus');
 assert.equal(filtering.filterSearchResults('[.*+?',entries).length,0);assert.equal(filtering.filterSearchResults('',entries,1).length,1);
 assert.equal(filtering.filterSearchResults('XAT',entries)[0].terms,undefined);
});
test('public index loads once while fresh, never sends search terms, and rejects external destinations',async()=>{
 let calls=0;const entry={title:'XAT',href:'/xat-mock-test',description:'Practice',kind:'Exam'};
 const api=load('../lib/search-client.ts',{}, {fetch:async(url,options)=>{calls++;assert.equal(url,'/api/search');assert.equal(options.cache,'no-store');return {ok:true,json:async()=>({entries:[entry]})};}});
 const signal=new AbortController().signal;assert.equal((await api.loadPublicSearchIndex(signal))[0].title,'XAT');await api.loadPublicSearchIndex(signal);assert.equal(calls,1);
 await api.loadPublicSearchIndex(signal,true);assert.equal(calls,2);
 for(const href of ['https://external.example','javascript:alert(1)','//external.example','//evil','/login?token=private']){
  const bad=load('../lib/search-client.ts',{}, {fetch:async()=>({ok:true,json:async()=>({entries:[{...entry,href}]})})});await assert.rejects(bad.loadPublicSearchIndex(signal),/unavailable/);
 }
});
test('search index failure returns a retryable service error instead of an empty successful catalogue',async()=>{
 const api=load('../app/api/search/route.ts',{'next/server':{NextResponse:{json:(body,init={})=>({body,status:init.status||200})}},'@/lib/catalog':{getCatalog:async()=>{throw Error('private database failure');}},'@/lib/site-search':{buildSearchIndex:()=>{throw Error('must not run');}}});
 const response=await api.GET();assert.equal(response.status,503);assert.doesNotMatch(JSON.stringify(response.body),/database/);
});
