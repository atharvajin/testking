import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(file,modules,globals={}) {const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});const exports={};runInNewContext(outputText,{exports,require:n=>modules[n],Headers,URL,AbortSignal,process:{env:{}},...globals});return exports;}
const analytics=load('../lib/site-analytics.ts',{});
function setup({admin=false,level='aal1',signedIn=true}={}) {
 const jar=()=>({getAll:()=>[],set:()=>{},has:()=>false});
 const NextResponse={next:opts=>({kind:'next',forwarded:opts.request.headers,cookies:jar()}),json:(_body,opts)=>({status:opts.status}),redirect:url=>({kind:'redirect',url:String(url),cookies:jar()})};
 return load('../lib/supabase/middleware.ts',{'@/lib/backend-diagnostics':{diagnosticFetch:()=>{}},'next/server':{NextResponse},'@/lib/guest-access':{isGuest:()=>false},'@/lib/site-analytics':analytics,'@supabase/ssr':{createServerClient:()=>({auth:{getClaims:async()=>({data:{claims:signedIn?{sub:'admin-id'}:null}}),mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level}})}},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_admin:admin,is_banned:false}})})})})})}});
}
const request=path=>({method:'GET',nextUrl:new URL('https://testking.com'+path),headers:new Headers(),cookies:{getAll:()=>[]}});
test('live preview requires a registered admin with MFA and rejects private routes',async()=>{
 for(const options of [{signedIn:false},{admin:false,level:'aal2'},{admin:true,level:'aal1'}])assert.equal((await setup(options).updateSession(request('/exams?_heatmap_preview=1'))).status,403);
 const admin=setup({admin:true,level:'aal2'});
 const response=await admin.updateSession(request('/exams?_heatmap_preview=1'));
 assert.equal(response.kind,'next');assert.equal(response.forwarded.get('x-heatmap-preview'),'1');
 assert.equal((await admin.updateSession(request('/results/private?_heatmap_preview=1'))).status,403);
});
test('preview database client never forwards signed-in cookies',async()=>{
 let options;
 const api=load('../lib/supabase/server.ts',{'@/lib/server-diagnostics':{diagnosticFetch:()=>{}},'react':{cache:fn=>fn},'next/headers':{headers:async()=>({get:()=> '1'}),cookies:async()=>({getAll:()=>[{name:'auth',value:'private'}],set:()=>{}})},'@supabase/ssr':{createServerClient:(_url,_key,config)=>{options=config;return {};}}},{AbortSignal});
 await api.createClient();assert.equal(options.cookies.getAll().length,0);
});

test('ordinary navigation does not repeat the page account lookup and login authenticates only in its handler',async()=>{
 let profiles=0,claims=0;
 const jar={getAll:()=>[],has:()=>false,set:()=>{}};
 const api=load('../lib/supabase/middleware.ts',{
  '@/lib/backend-diagnostics':{diagnosticFetch:()=>{}},'next/server':{NextResponse:{next:()=>({kind:'next',cookies:jar})}},
  '@/lib/guest-access':{isGuest:()=>false},'@/lib/site-analytics':analytics,
  '@supabase/ssr':{createServerClient:()=>({auth:{getClaims:async()=>{claims++;return {data:{claims:{sub:'student'}}};}},from:()=>{profiles++;throw Error('Unexpected duplicate profile read');}})},
 });
 assert.equal((await api.updateSession(request('/dashboard'))).kind,'next');
 assert.equal(claims,1);assert.equal(profiles,0);
 assert.equal((await api.updateSession(request('/api/auth/login'))).kind,'next');
 assert.equal(claims,1,'login must not validate the old session before signing in');
 assert.equal((await api.updateSession(request('/api/search'))).kind,'next');
 assert.equal(claims,1,'the public search index must not wait for authentication');
 await api.updateSession(request('/admin'));
 assert.equal(claims,2);assert.equal(profiles,0,'Admin profile gate runs once at the page data boundary');
 await api.updateSession(request('/api/admin/heatmaps'));
 assert.equal(claims,3,'private report requests still validate the session');
});
