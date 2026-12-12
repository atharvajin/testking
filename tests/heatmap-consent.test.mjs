import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
const source=readFileSync(new URL('../app/api/consent/route.ts',import.meta.url),'utf8');
const version=readFileSync(new URL('../lib/legal.ts',import.meta.url),'utf8').match(/PRIVACY_VERSION = "([^"]+)"/)[1];
function setup({user={id:'fixture-user'},error=null}={}){
 const calls=[],cookies=[];
 const modules={'next/server':{NextResponse:{json:(body,init={})=>({body,status:init.status||200,cookies:{set:(...args)=>cookies.push(args)}})}},'@/lib/legal':{PRIVACY_VERSION:version},'@/lib/heatmap-network':{heatmapNetwork:()=> 'a'.repeat(64)},'@/lib/supabase/server':{createClient:async()=>({auth:{getUser:async()=>({data:{user}})},rpc:async(name,args)=>{calls.push({name,args});return {error:name==='record_consent'?error:null};}})}};
 const exports={};const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 runInNewContext(outputText,{exports,require:n=>modules[n],process:{env:{NODE_ENV:'production'}},console:{error:()=>{}}});
 return {api:exports,calls,cookies};
}
const request=(headers={})=>new Request('https://testking.com/api/consent',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({granted:true})});
test('consent acknowledgement accepts the current policy revision before setting the collector cookie',async()=>{
 const h=setup();const r=await h.api.POST(request());assert.equal(r.status,200);assert.equal(r.body.granted,true);assert.equal(h.calls[0].args.p_version,version);assert.equal(h.cookies[0][1],'accepted');assert.equal(h.cookies[0][2].httpOnly,true);
});
test('anonymous consent works and a privacy signal prevents enabling collection',async()=>{
 const anon=setup({user:null});assert.equal((await anon.api.POST(request())).body.granted,true);assert.equal(anon.calls.length,0);
 const optedOut=setup();assert.equal((await optedOut.api.POST(request({'sec-gpc':'1'}))).body.granted,false);assert.equal(optedOut.cookies[0][1],'declined');
});
test('failed consent persistence is visible in diagnostics and cannot enable the collector cookie',async()=>{
 const h=setup({error:{code:'23514'}});assert.equal((await h.api.POST(request())).status,503);assert.equal(h.cookies.length,0);assert.equal(h.calls[1].name,'note_heatmap_failure');assert.equal(h.calls[1].args.p_code,'consent_unavailable');
});
test('confirmed consent is reused without account lookups and stale policy cookies need acknowledgement',()=>{
 const h=setup();
 const req=(policy=version,privacy=false)=>({cookies:{get:name=>({value:name==='ilovemocks_analytics'?'accepted':policy})},headers:new Headers(privacy?{'sec-gpc':'1'}:{})});
 assert.equal(h.api.GET(req()).body.granted,true);assert.equal(h.api.GET(req('2026-12-07')).body.granted,false);assert.equal(h.api.GET(req(version,true)).body.granted,false);assert.equal(h.calls.length,0);
});

test('heatmap ingestion rejects stale consent revisions and privacy signals before accessing storage',async()=>{
 const modules={'next/server':{NextResponse:{json:(body,init={})=>({body,status:init.status||200})}},'@/lib/legal':{PRIVACY_VERSION:version},'@/lib/heatmap-network':{heatmapNetwork:()=> 'a'.repeat(64)},'@/lib/first-party-heatmaps':{validateHeatBatch:()=>true,heatmapStoragePath:p=>p}};
 let writes=0;modules['@/lib/supabase/server']={createClient:async()=>({rpc:async()=>{writes++;return {data:{ok:true},error:null};}})};
 const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL('../app/api/analytics/heatmap/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:n=>modules[n],console});
 const req=(policy,privacy={})=>({cookies:{get:name=>({value:name==='ilovemocks_analytics'?'accepted':policy})},headers:new Headers(privacy),text:async()=>JSON.stringify({path:'/'})});
 for(const r of [req(undefined),req('old'),req(version,{'sec-gpc':'1'}),req(version,{dnt:'1'})])assert.equal((await exports.POST(r)).status,403);
 assert.equal(writes,0);assert.equal((await exports.POST(req(version))).status,200);assert.equal(writes,1);
});
