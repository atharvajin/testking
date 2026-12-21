import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import ts from "typescript";

function load(file,modules={},globals={}) {
  const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
  const exports={};runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},URL,console,...globals});return exports;
}
const api=load("../lib/site-analytics.ts");
test("provider status reports saved URL rules and unavailable settings honestly",async()=>{
  let calls=0;
  let response={ok:true,json:async()=>({heatmaps:{urlAllowlist:["https://testking-one.vercel.app/",null]}})};
  const status=load("../lib/posthog-status.ts",{},{AbortSignal,fetch:async()=>{calls++;return response;}});
  assert.equal((await status.getPosthogStatus(undefined)).state,"missing");assert.equal(calls,0);
  const enabled=await status.getPosthogStatus("phc_test");
  assert.equal(enabled.state,"enabled");assert.deepEqual([...enabled.captureUrls],["https://testking-one.vercel.app/"]);
  response={ok:true,json:async()=>({heatmaps:false})};assert.equal((await status.getPosthogStatus("phc_test")).state,"disabled");
  response={ok:false};assert.equal((await status.getPosthogStatus("phc_test")).state,"unreachable");
});
const origin="https://testking-one.vercel.app";
const event=(name,url,properties={})=>({event:name,properties:{$current_url:url,distinct_id:"temporary-anonymous-id",...properties},timestamp:new Date()});

test("only the three public page groups can be captured",()=>{
  for(const path of ["/","/exams","/exams/snap","/tests/snap-mock-1"])assert.equal(api.analyticsPage(path),true);
  for(const path of ["/admin","/admin/heatmaps","/login","/register","/reset-password","/dashboard","/calendar","/planner","/notebook","/results/id","/exam/take/id","/exams?email=private"])assert.equal(api.analyticsPage(path),false);
  assert.equal(api.browserPrivacyOptOut({globalPrivacyControl:true}),true);
  assert.equal(api.browserPrivacyOptOut({doNotTrack:"1"}),true);
  assert.equal(api.browserPrivacyOptOut({doNotTrack:null}),false);
});

test("events strip query strings and identifiers, and reject private or unrelated events",()=>{
  const input=event("$pageview",origin+"/exams?email=private#answers",{email:"student@example.invalid",$referrer:origin+"/login?token=private",$initial_current_url:origin+"/register?email=private",$prev_pageview_url:origin+"/results/private",$set:{name:"Student"},$ip:"127.0.0.1"});
  input.$set_once={email:"private"};
  const result=api.filterAnalyticsEvent(input,"/exams",origin);
  assert.equal(result.properties.$current_url,origin+"/exams");assert.equal(result.properties.$pathname,"/exams");
  assert.equal(result.properties.$geoip_disable,true);assert.equal(result.properties.distinct_id,"temporary-anonymous-id");
  assert.doesNotMatch(JSON.stringify(result),/private|127\.0\.0\.1|Student/);
  for(const url of [origin+"/login",origin+"/results/id","https://external.example/exams"])assert.equal(api.filterAnalyticsEvent(event("$pageview",url),"/exams",origin),null);
  assert.equal(api.filterAnalyticsEvent(event("$snapshot",origin+"/"),"/",origin),null);
});

test("buffered heatmaps retain public clicks after navigation without retaining private URLs or queries",()=>{
  const points=[{x:10,y:20,type:"click"}];
  const input=event("$$heatmap",origin+"/login?token=private",{$heatmap_data:{[origin+"/exams?email=private"]:points,[origin+"/exams#private"]:points,[origin+"/results/private"]:points,"https://external.example/exams":points}});
  const result=api.filterAnalyticsEvent(input,"/login",origin);
  assert.equal(result.properties.$current_url,origin+"/exams");assert.equal(result.properties.$heatmap_data[origin+"/exams"].length,2);
  assert.equal(Object.keys(result.properties.$heatmap_data).length,1);assert.doesNotMatch(JSON.stringify(result),/private|external/);
  assert.equal(api.filterAnalyticsEvent(event("$$heatmap",origin+"/",{$heatmap_data:{[origin+"/exam/take/private"]:points}}),"/",origin),null);
});

test("public scroll attribution survives SPA exits without exposing private destinations",()=>{
  const exit=api.filterAnalyticsEvent(event("$pageview",origin+"/login?token=private",{$title:"Private login",$prev_pageview_pathname:"/exams",$prev_pageview_max_scroll:500,$prev_pageview_max_content:1300}),"/login",origin);
  assert.equal(exit.event,"$pageleave");assert.equal(exit.properties.$current_url,origin+"/exams");assert.equal(exit.properties.$prev_pageview_pathname,"/exams");assert.equal(exit.properties.$prev_pageview_max_scroll,500);assert.doesNotMatch(JSON.stringify(exit),/private|Private|login/);
  const entrance=api.filterAnalyticsEvent(event("$pageview",origin+"/exams",{$prev_pageview_pathname:"/results/private",$prev_pageview_max_scroll:300}),"/exams",origin);
  assert.equal(entrance.properties.$prev_pageview_max_scroll,undefined);assert.equal(entrance.properties.$prev_pageview_pathname,undefined);
});

test("SDK configuration disables replay, profiles, form capture and unrelated products",()=>{
  const options=api.posthogOptions("https://us.i.posthog.com",()=>null);
  assert.equal(options.disable_session_recording,true);assert.equal(options.person_profiles,"never");assert.equal(options.persistence,"memory");
  assert.equal(options.mask_all_text,true);assert.equal(options.mask_all_element_attributes,true);assert.equal(options.autocapture.capture_copied_text,false);
  assert.equal(JSON.stringify(options.autocapture.dom_event_allowlist),JSON.stringify(["click"]));assert.equal(options.capture_heatmaps,true);assert.equal(options.capture_pageleave,"if_capture_pageview");
  assert.equal(options.disable_surveys,true);assert.equal(options.capture_exceptions,false);assert.equal(options.advanced_disable_feature_flags,true);assert.notEqual(options.advanced_disable_flags,true);
  assert.equal(api.analyticsHost("https://external.example"),"https://us.i.posthog.com");
  assert.equal(api.analyticsProjectUrl("795205","https://us.i.posthog.com"),"https://us.posthog.com/project/795205/heatmaps");assert.equal(api.analyticsProjectUrl("bad",""),null);
});

test("PostHog can frame only public heatmap pages; sensitive pages retain frame protections",async()=>{
  const config=load("../next.config.ts",{"node:path":{default:{join:(...parts)=>parts.join("/")}}},{process:{env:{NODE_ENV:"production",NEXT_PUBLIC_POSTHOG_HOST:"https://us.i.posthog.com"},cwd:()=>"/test"}}).default;
  const rules=await config.headers();
  const policies=load("../lib/security/csp.ts");
  const base=policies.contentSecurityPolicy("test-nonce","/login");
  assert.match(base,/frame-ancestors 'none'/);assert.match(base,/https:\/\/us\.i\.posthog\.com/);assert.doesNotMatch(base,/'unsafe-eval'/);
  assert.match(policies.contentSecurityPolicy("test-nonce","/exams"),/frame-ancestors 'self' https:\/\/us\.posthog\.com/);
  assert.match(base,/'nonce-test-nonce' 'strict-dynamic'/);assert.doesNotMatch(base,/script-src[^;]*'unsafe-inline'/);
  assert.equal(rules[0].headers.find(header=>header.key==="Strict-Transport-Security").value,"max-age=31536000; includeSubDomains");
  for(const path of ["/admin/:path*","/exam/:path*","/login","/results/:path*"])assert.equal(rules.find(rule=>rule.source===path).headers.find(header=>header.key==="X-Frame-Options").value,"DENY");
});

function tracker({choice=null,privacy=false,storageBlocked=false,legacyChoice=null,legacyKey="ilovemocks:analytics-consent:v1"}={}) {
  const hooks=[];let cursor=0,pending=[];let path="/exams";let imports=0;
  const values=new Map(choice?[[api.ANALYTICS_CONSENT_KEY,choice]]:[]),calls=[];
  if(legacyChoice)values.set(legacyKey,legacyChoice);
  const window=new EventTarget();window.location={pathname:path,origin};window.self=window;window.top=window;
  const react={
    useState:initial=>{const i=cursor++;if(!hooks[i])hooks[i]={value:initial};return [hooks[i].value,value=>{hooks[i].value=value;}];},
    useEffect:(effect,deps)=>{const i=cursor++,previous=hooks[i];if(!previous||deps.some((value,index)=>value!==previous.deps[index])){hooks[i]={deps,cleanup:previous?.cleanup};pending.push(()=>{hooks[i].cleanup?.();hooks[i].cleanup=effect();});}},
  };
  let optedOut=false;
  const sdk={init:(_key,options)=>calls.push({type:"init",options}),set_config:options=>calls.push({type:"config",options}),opt_out_capturing:()=>{optedOut=true;calls.push({type:"out"});},opt_in_capturing:()=>{optedOut=false;calls.push({type:"in"});},has_opted_out_capturing:()=>optedOut,capture:event=>calls.push({type:"capture",event})};
  const modules={react,"next/navigation":{usePathname:()=>path},"next/link":{default:()=>null},"react/jsx-runtime":{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})},"@/lib/site-analytics":api};
  modules["@/lib/heatmap-collector"]={startHeatmapCollector:(path)=>{imports++;calls.push({type:"start",path});return ()=>calls.push({type:"stop"});}};
  const component=load("../components/SiteAnalytics.tsx",modules,{window,localStorage:{getItem:key=>{if(storageBlocked)throw Error("Blocked");return values.get(key)??null;},setItem:(key,value)=>{if(storageBlocked)throw Error("Blocked");values.set(key,value);}},navigator:{globalPrivacyControl:privacy},Event,CustomEvent,AbortSignal,setTimeout,clearTimeout,fetch:async()=>({ok:true,json:async()=>({granted:true})}),process:{env:{NEXT_PUBLIC_POSTHOG_KEY:"phc_test_project_token",NEXT_PUBLIC_POSTHOG_HOST:"https://us.i.posthog.com"}}});
  const render=()=>{cursor=0;const ui=component.default();const effects=pending;pending=[];effects.forEach(effect=>effect());return ui;};
  return {render,calls,component,imports:()=>imports,setPath:value=>{path=value;window.location.pathname=value;}};
}
const settle=()=>new Promise(setImmediate);
test("First-party collector starts only for a consenting visitor, stays off for privacy opt-outs, and pauses on private navigation",async()=>{
  const declined=tracker({choice:"declined"});declined.render();declined.render();await settle();assert.equal(declined.imports(),0);
  const privateBrowser=tracker({choice:"accepted",privacy:true});privateBrowser.render();privateBrowser.render();await settle();assert.equal(privateBrowser.imports(),0);
  const accepted=tracker({choice:"accepted"});accepted.render();accepted.render();await settle();assert.equal(accepted.imports(),1);assert.equal(accepted.calls.filter(call=>call.type==="start").length,1);
  accepted.setPath("/exam/take/private");accepted.render();await settle();assert.equal(accepted.calls.at(-1).type,"stop");
});
test("consent withdrawal during consent synchronization prevents collection and storage failures keep consent in memory",async()=>{
  const canceled=tracker({choice:"accepted"});canceled.render();canceled.render();canceled.component.chooseAnalyticsConsent("declined");canceled.render();await settle();assert.equal(canceled.calls.filter(call=>call.type==="start").length,0);
  const blockedStorage=tracker({storageBlocked:true});blockedStorage.render();blockedStorage.render();blockedStorage.component.chooseAnalyticsConsent("accepted");blockedStorage.render();await settle();assert.equal(blockedStorage.calls.filter(call=>call.type==="start").length,1);
});



test("expanded campaign collection asks previous accepting visitors again and preserves previous refusals",async()=>{
 const oldAccepted=tracker({legacyChoice:"accepted"});oldAccepted.render();oldAccepted.render();await settle();assert.equal(oldAccepted.imports(),0);assert.equal(oldAccepted.component.readAnalyticsConsent(),null);
 const oldDeclined=tracker({legacyChoice:"declined"});oldDeclined.render();oldDeclined.render();await settle();assert.equal(oldDeclined.imports(),0);assert.equal(oldDeclined.component.readAnalyticsConsent(),"declined");
});

test("performance collection renews v2 acceptance and preserves v2 refusals",()=>{
 for(const [legacyChoice,expected] of [["accepted",null],["declined","declined"]]){
  const t=tracker({legacyChoice,legacyKey:"ilovemocks:analytics-consent:v2"});assert.equal(t.component.readAnalyticsConsent(),expected);
 }
});
