import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(file,modules={},globals={}){
 const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 const exports={};runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},URL,URLSearchParams,AbortSignal,Response,console,...globals});return exports;
}
const analytics=load('../lib/site-analytics.ts');
const env={POSTHOG_PERSONAL_API_KEY:'server-secret-fixture',POSTHOG_PROJECT_ID:'795205'};
const id='12345678-1234-1234-1234-123456789abc';
const modules={'server-only':{},'@/lib/site-analytics':analytics};
const server=(fetch,environment=env)=>load('../lib/admin-heatmaps.ts',modules,{process:{env:environment},fetch});

test('heatmap requests reject invalid selections and private, foreign or credential-bearing URLs',()=>{
 const api=server();
 for(const url of ['https://other.example/exams','https://testking.com/login','http://testking.com/','https://user:pass@testking.com/','https://testking.com/exams?token=private'])assert.equal(api.publicHeatmapUrl(url),null);
 assert.equal(api.publicHeatmapUrl('https://testking-one.vercel.app/tests/snap-mock-1'),'https://testking-one.vercel.app/tests/snap-mock-1');
 for(const query of ['page=invalid',`page=${id}&width=999999`,`page=${id}&days=800`,`page=${id}&width=NaN`])assert.throws(()=>api.heatmapSelection(new URLSearchParams(query)));
 assert.equal(api.heatmapSelection(new URLSearchParams(`page=${id}&width=1280&days=30`)).days,30);
});
test('private provider reads pin the project, refuse redirects, and expose no credentials in errors',async()=>{
 let request;
 const api=server(async(url,options)=>{request={url,options};return new Response('{}',{status:403});});
 await assert.rejects(api.posthogRead('/saved/'),error=>error.code==='access'&&!error.message.includes('secret'));
 assert.equal(request.url,'https://us.posthog.com/api/projects/795205/saved/');
 assert.equal(request.options.headers.Authorization,'Bearer server-secret-fixture');
 assert.equal(request.options.redirect,'error');assert.equal(request.options.cache,'no-store');
 await assert.rejects(server(()=>{throw Error('should not fetch');},{}).posthogRead('/saved/'),error=>error.code==='missing');
});
test('saved page list omits identities and only matches public screenshots to the same data URL',async()=>{
 const rows=[{id,name:'Exams',url:'https://testking-one.vercel.app/exams',snapshots:[{width:1280,has_content:true},{width:390,has_content:false}],created_by:{email:'private'}},{id,url:'https://testking.com/admin',snapshots:[]},{id,url:'https://testking.com/exams',data_url:'https://testking.com/results/private',snapshots:[]}];
 const pages=await server(async()=>Response.json({results:rows})).getHeatmapPages();
 assert.equal(pages.length,1);assert.deepEqual([...pages[0].widths],[1280]);assert.doesNotMatch(JSON.stringify(pages),/private|created_by/);
});
test('click and scroll reads share exact URL, time and viewport filters; malformed points are excluded',async()=>{
 const requests=[];
 const api=server(async(url)=>{requests.push(new URL(url));return Response.json(url.includes('type=click')?{results:[{count:4,pointer_relative_x:.5,pointer_y:200,pointer_target_fixed:false},{count:1,pointer_relative_x:9,pointer_y:200,pointer_target_fixed:false}],has_more:true}:{results:[{scroll_depth_bucket:100,bucket_count:2,cumulative_count:3},{scroll_depth_bucket:500,bucket_count:1,cumulative_count:1}]});});
 const result=await api.getHeatmapData({id,url:'https://testking-one.vercel.app/exams',widths:[1280]},1280,7);
 assert.equal(result.clicks.length,1);assert.equal(result.clicks[0].x,.5);assert.equal(result.truncated,true);
 assert.equal(result.scroll[1].cumulative,1);assert.equal(requests.length,2);
 for(const url of requests){assert.equal(url.searchParams.get('url_exact'),'https://testking-one.vercel.app/exams');assert.equal(url.searchParams.get('viewport_width_min'),'0');assert.equal(url.searchParams.get('limit'),'5000');assert.ok(url.searchParams.has('timestamp_from'));}
 await assert.rejects(api.getHeatmapData({id,widths:[1280]},390,7));
});
test('scroll reach uses page-exit counts, supports shallow pages, and never invents visitors',()=>{
 const api=load('../lib/heatmap-view.ts');
 const rows=[{depth:200,count:3,cumulative:4},{depth:800,count:1,cumulative:1}];
 assert.equal(api.scrollReach(rows,0),100);assert.equal(api.scrollReach(rows,500),25);assert.equal(api.scrollReach(rows,1000),0);assert.equal(api.scrollReach([],500),0);
});
test('admin checks reject guests, ordinary users and banned admins',async()=>{
 for(const [user,profile,status] of [[null,null,401],[{id:'x'},{is_admin:false},403],[{id:'x'},{is_admin:true,is_banned:true},403],[{id:'x'},{is_admin:true,is_banned:false},null]]){
   const api=load('../lib/admin-access.ts',{'@/lib/supabase/server':{getUser:async()=>({data:{user,profile}}),createClient:async()=>({auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal2'},error:null})}},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:profile})})})})})}});
   assert.equal(await api.adminAccess(),status);
 }
});
test('both data and image endpoints enforce admin access before any provider request',async()=>{
 for(const file of ['../app/api/admin/heatmaps/route.ts','../app/api/admin/heatmaps/image/route.ts']){
  for(const denied of [401,403]){
   let reads=0;
   const api=load(file,{'next/server':{NextResponse:{json:(data,init)=>Response.json(data,init)}},'@/lib/admin-access':{adminAccess:async()=>denied},'@/lib/native-heatmap-server':{readNativeHeatmaps:()=>{reads++;throw Error('read');}},'@/lib/first-party-heatmaps':{HEATMAP_VERSION:'test-layout'},'@/lib/admin-heatmaps':{HeatmapError:class extends Error{},getHeatmapPages:()=>{reads++;throw Error('read');}}});
   const response=await api.GET({});assert.equal(response.status,denied);assert.equal(reads,0);assert.equal(response.headers.get('cache-control'),'private, no-store');
  }
 }
});
