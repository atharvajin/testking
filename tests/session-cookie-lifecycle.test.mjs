import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

function setup(refreshed=[]) {
 const jar=()=>{const values=new Map();return {getAll:()=>[...values.values()],set:(name,value,options)=>values.set(name,{name,value,...options})};};
 let reads=0,config;
 const NextResponse={next:options=>({cookies:jar(),forwarded:options.request.headers}),redirect:()=>({cookies:jar()})};
 const exports={};
 runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/supabase/middleware.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
  exports,Headers,URL,AbortSignal,process:{env:{NODE_ENV:'production'}},
  require:name=>({'@/lib/backend-diagnostics':{diagnosticFetch:()=>{}},'next/server':{NextResponse},'@/lib/guest-access':{isGuest:()=>false},'@/lib/site-analytics':{analyticsPage:()=>true},'@supabase/ssr':{createServerClient:(_url,_key,options)=>{config=options;return {auth:{getClaims:async()=>{reads++;if(refreshed.length)await options.cookies.setAll(refreshed);return {data:{claims:{sub:'account'}}};}}};}}}[name]),
 });
 const request=(path,method='GET')=>{const headers=new Headers({cookie:'sb-example-auth-token=old-account'});const cookies=jar();cookies.set('sb-example-auth-token','old-account');return {method,nextUrl:new URL('https://example.invalid'+path),headers,cookies};};
 return {update:exports.updateSession,request,reads:()=>reads,options:()=>config};
}

test('ordinary responses never reissue the incoming account cookie',async()=>{
 const fixture=setup();
 for(const path of ['/','/planner','/api/admin/practice-library/example']){
  const response=await fixture.update(fixture.request(path));
  assert.equal(response.cookies.getAll().length,0,'A late response must not restore the previous account');
 }
});

test('login and signout own their cookie changes without middleware session refreshes',async()=>{
 const fixture=setup([{name:'sb-example-auth-token',value:'refreshed-old-account'}]);
 for(const path of ['/api/auth/login','/auth/signout']){
  const response=await fixture.update(fixture.request(path,'POST'));
  assert.equal(response.cookies.getAll().length,0);
 }
 assert.equal(fixture.reads(),0);
});

test('real refreshes keep secure cookie policy and obsolete chunk deletions intact',async()=>{
 const fixture=setup([{name:'sb-example-auth-token',value:'new-account',options:{maxAge:604800}},{name:'sb-example-auth-token.1',value:'',options:{maxAge:0}}]);
 const response=await fixture.update(fixture.request('/dashboard'));
 const [current,deleted]=response.cookies.getAll();
 assert.equal(current.value,'new-account');assert.equal(current.httpOnly,true);assert.equal(current.secure,true);assert.equal(current.sameSite,'lax');assert.equal(current.maxAge,604800);
 assert.equal(deleted.value,'');assert.equal(deleted.maxAge,0);
 assert.equal(fixture.options().cookieOptions.maxAge,604800);
});
