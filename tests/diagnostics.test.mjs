import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
function load(file,modules={},globals={}){const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});const exports={};runInNewContext(outputText,{exports,require:n=>{if(!(n in modules))throw Error(n);return modules[n];},URL,Headers,Response,Map,Date,console,...globals});return exports;}
const diagnostics=load('../lib/diagnostics.ts');
test('diagnostic records mask private identifiers, unknown slugs and query strings',()=>{
 assert.equal(diagnostics.diagnosticRoute('/results/private-student-id?token=secret'),'/results/[id]');
 assert.equal(diagnostics.diagnosticRoute('/exam/take/private-id'),'/exam/take/[id]');
 assert.equal(diagnostics.diagnosticRoute('/unknown-person-email@example.invalid'),'/[other]');
 const detail=diagnostics.diagnosticFailure({name:'TimeoutError',message:'password secret',digest:'12345',code:'42501'});
 assert.equal(diagnostics.diagnosticFailure({name:'TypeError',message:'Cannot read properties of undefined'}).kind,'application');
 assert.equal(diagnostics.diagnosticFailure({name:'TypeError',message:'fetch failed'}).kind,'network');
 assert.equal(diagnostics.diagnosticFailure({name:'AbortError'}).kind,'cancelled');
 assert.equal(detail.kind,'timeout');assert.equal(detail.reference,'12345');assert.doesNotMatch(JSON.stringify(detail),/password|secret/);
 assert.equal(diagnostics.diagnosticFailure({digest:'<script>bad</script>'}).reference,undefined);
});
test('backend timing logs report slow/failing operations without credentials or response contents',async()=>{
 let now=0,fail=false,cancel=false;const logs=[];
 const api=load('../lib/backend-diagnostics.ts',{'server-only':{},'@/lib/diagnostics':diagnostics},{performance:{now:()=>now},console:{warn:v=>logs.push(JSON.parse(v)),error:v=>logs.push(JSON.parse(v)),info:v=>logs.push(JSON.parse(v))},fetch:async()=>{now+=1200;if(cancel)throw Object.assign(Error('aborted'),{name:'AbortError'});if(fail)throw Object.assign(Error('private database detail'),{name:'TimeoutError'});return new Response('private response',{status:200});}});
 await api.diagnosticFetch('https://provider.invalid/rest/v1/profiles?email=secret',{headers:{Authorization:'Bearer secret'}});
 assert.equal(logs[0].durationMs,1200);assert.equal(logs[0].operation,'rest.profiles');assert.equal(logs[0].outcome,'slow');
 fail=true;await assert.rejects(api.diagnosticFetch('https://provider.invalid/auth/v1/token?password=secret'));
 cancel=true;await assert.rejects(api.diagnosticFetch('https://provider.invalid/rest/v1/profiles'));assert.equal(logs[2].outcome,'cancelled');
 assert.equal(logs[1].kind,'timeout');assert.doesNotMatch(JSON.stringify(logs),/secret|private|Bearer/);
});
const vitals=load('../lib/vitals.ts',{'@/lib/site-analytics':{analyticsPage:p=>p==='/'||p==='/exams'}});
test('performance payloads allow only bounded public values without identifiers',()=>{
 assert.equal(vitals.validVitals({path:'/exams',metrics:[{name:'LCP',value:2450}]}),true);
 for(const bad of [{path:'/login',metrics:[{name:'LCP',value:1}]},{path:'/?email=private',metrics:[{name:'LCP',value:1}]},{path:'/',email:'private',metrics:[{name:'CLS',value:0}]},{path:'/',metrics:[{name:'LCP',value:Infinity}]},{path:'/',metrics:[{name:'CLS',value:11}]},{path:'/',metrics:[{name:'INP',value:1,target:'Password'}]}])assert.equal(vitals.validVitals(bad),false);
});
test('vitals ingestion enforces current consent, browser opt-outs, origin and request bounds',async()=>{
 const events=[];
 const api=load('../app/api/diagnostics/vitals/route.ts',{'next/server':{NextResponse:{json:(body,options)=>Response.json(body,options)}},'@/lib/vitals':vitals,'@/lib/legal':{PRIVACY_VERSION:'new-policy'},'@/lib/heatmap-network':{heatmapNetwork:()=> 'fixture'},'@/lib/security/csp':{mutationIsSameOrigin:origin=>origin==='https://example.invalid'},'@/lib/diagnostics':diagnostics},{console:{info:v=>events.push(JSON.parse(v))}});
 const request=(opts={})=>({url:'https://example.invalid/api/diagnostics/vitals',headers:new Headers({origin:'https://example.invalid',...(opts.headers||{})}),cookies:{get:name=>({value:name==='ilovemocks_analytics'?(opts.consent||'accepted'):(opts.policy||'new-policy')})},text:async()=>opts.raw||JSON.stringify({path:'/',metrics:[{name:'LCP',value:1234.5678}]})});
 for(const opts of [{consent:'declined'},{policy:'old-policy'},{headers:{'sec-gpc':'1'}},{headers:{dnt:'1'}},{headers:{origin:'https://evil.invalid'}}])assert.equal((await api.POST(request(opts))).status,403);
 assert.equal(events.length,0);assert.equal((await api.POST(request({headers:{'content-length':'2000'}}))).status,413);
 assert.equal((await api.POST(request({raw:'invalid json'}))).status,400);
 assert.equal((await api.POST(request())).status,202);assert.equal(events[0].value,1234.568);
 for(let i=0;i<35;i++)await api.POST(request());
 assert.equal((await api.POST(request())).status,429);
});

test('client vitals stop on withdrawal, privacy opt-outs and private navigation',async()=>{
 let callback,choice='accepted',privacy=false;const sent=[];
 const window={location:{pathname:'/'}};window.self=window;window.top=window;
 const api=load('../components/PerformanceVitals.tsx',{
  react:{useCallback:fn=>fn,useRef:current=>({current})},'next/navigation':{usePathname:()=> '/'},'next/web-vitals':{useReportWebVitals:fn=>{callback=fn;}},
  '@/components/SiteAnalytics':{readAnalyticsConsent:()=>choice},'@/lib/site-analytics':{analyticsPage:path=>path==='/',browserPrivacyOptOut:()=>privacy},
 },{window,Blob,navigator:{sendBeacon:(_url,body)=>{sent.push(body);return true;}}});
 api.default();callback({name:'LCP',value:1234});callback({name:'LCP',value:1234});assert.equal(sent.length,1);
 choice='declined';callback({name:'CLS',value:.1});privacy=true;choice='accepted';callback({name:'INP',value:100});assert.equal(sent.length,1);
 privacy=false;window.location.pathname='/login';callback({name:'INP',value:100});assert.equal(sent.length,1);
 assert.doesNotMatch(await sent[0].text(),/target|email|user|id/);
});

test('request-error instrumentation exposes only a safe support reference and route template',async()=>{
 const logs=[];const api=load('../instrumentation.ts',{'@/lib/diagnostics':diagnostics},{console:{error:value=>logs.push(JSON.parse(value))}});
 await api.onRequestError({name:'Error',message:'student@example.invalid password secret',digest:'123456'}, {path:'/results/private-id?token=secret',method:'GET'}, {routePath:'/results/[attemptId]'});
 assert.equal(logs[0].reference,'123456');assert.equal(logs[0].route,'/results/[id]');assert.doesNotMatch(JSON.stringify(logs),/student|password|secret|private-id/);
});

test('layout failures have a self-contained fallback without leaking raw errors',()=>{
 const Global=load('../app/global-error.tsx',{'react/jsx-runtime':jsx}).default;
 const html=renderToStaticMarkup(createElement(Global,{error:Object.assign(Error('password secret student@example.invalid'),{digest:'123456'}),reset:()=>{}}));
 assert.match(html,/<html/);assert.match(html,/<body/);assert.match(html,/Support reference/);assert.match(html,/123456/);assert.doesNotMatch(html,/password|secret|student@example/);
});
