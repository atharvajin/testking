import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function load(file, modules={}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"), { compilerOptions: { module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX } });
  const exports={};
  runInNewContext(outputText,{exports,require:name=>{if(name==="@/lib/question-media")return load("../lib/question-media.ts",{});if(!(name in modules))throw new Error(name);return modules[name];},process:{env:{NODE_ENV:"production"}},console});
  return exports;
}
const access=load("../lib/guest-access.ts");
const exam=load("../lib/exam.ts");
const attempt="93000000-0000-4000-8000-000000000001";
const input={email:"student@example.invalid",password:"a-secure-password",name:"Student",mode:"signup",next:`/results/${attempt}`,attemptId:attempt,termsAccepted:true};
function setup(passwordError=null) {
  const calls=[];
  let user={id:"guest",email:"guest-sample@guest.testking.dev"},session={user:{id:"student",email:input.email}};
  const api=load("../lib/guest-actions.ts",{
    "@/lib/security/password-screening":{screenPassword:async()=>passwordError},
    "@/lib/guest-access":access,"@/lib/exam":exam,
    "@/lib/security/site-origin":{siteOrigin:async()=>"https://testking-one.vercel.app"},
    "@/lib/security/auth-limit":{authLimit:async()=>null,recordSecurityEvent:async()=>{}},
    "@/lib/legal":{TERMS_VERSION:"2026-12-07"},
    "@/lib/captcha":{TURNSTILE_SITE_KEY:""},
    "@/lib/guest-claim":{prepareGuestClaim:async(_,id)=>calls.push(["prepare",id]),completeGuestClaim:async()=>{calls.push(["claim"]);return `/results/${attempt}`;}},
    "@/lib/supabase/server":{
      getUser:async()=>({data:{user}}),createClient:async()=>({
        auth:{signUp:async args=>{calls.push(["signup",args]);return {data:{session,user:session?.user},error:null};},signInWithPassword:async args=>{calls.push(["signin",args]);return {data:{session,user:session?.user},error:null};}},
        from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_banned:false},error:null})})})}),
      }),
    },
  });
  return {api,calls,setSession:value=>session=value,setUser:value=>user=value};
}
test("guest access uses trusted Auth identity, including legacy guest emails",()=>{
  assert.equal(access.isGuest(null),true);
  assert.equal(access.isGuest({email:"guest-one@guest.testking.dev",user_metadata:{is_admin:true}}),true);
  assert.equal(access.isGuest({email:"student@example.invalid",is_anonymous:true}),true);
  assert.equal(access.isGuest({email:"student@example.invalid",user_metadata:{full_name:"Guest"}}),false);
});
test("guest signup secures ownership before changing Auth accounts and restores the result",async()=>{
  const s=setup(),result=await s.api.registerForMock(input);
  assert.equal(result.ok,true);assert.equal(result.next,input.next);
  assert.deepEqual(s.calls.map(c=>c[0]),["prepare","signup","claim"]);
});
test("email confirmation keeps the attempt pending without claiming it prematurely",async()=>{
  const s=setup();s.setSession(null);
  const result=await s.api.registerForMock(input);
  assert.equal(result.ok,false);assert.match(result.message,/confirmation link in the browser you used for this mock/);
  assert.deepEqual(s.calls.map(c=>c[0]),["prepare","signup"]);
});
test("existing accounts can sign in through the same gate and keep the guest attempt",async()=>{
  const s=setup(),result=await s.api.registerForMock({...input,name:"",mode:"signin"});
  assert.equal(result.ok,true);
  assert.deepEqual(s.calls.map(c=>c[0]),["prepare","signin","claim"]);
});
test("reserved guest addresses and malformed attempts cannot enter the signup flow",async()=>{
  const s=setup();
  assert.equal((await s.api.registerForMock({...input,email:"new@guest.testking.dev"})).ok,false);
  assert.equal((await s.api.registerForMock({...input,attemptId:"bad"})).ok,false);
  assert.equal(s.calls.length,0);
});
test("guest results stop before reading scores, answer keys, or rankings",async()=>{
  const forbidden=()=>{throw new Error("Guest result data must not be queried");};
  const stub={default:()=>null};
  const page=load("../app/results/[attemptId]/page.tsx",{
    "react/jsx-runtime":{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})},
    "next/link":stub,"next/navigation":{notFound:forbidden,redirect:forbidden},
    "@/lib/supabase/server":{createClient:async()=>({from:forbidden,rpc:forbidden}),getUser:async()=>({data:{user:{id:"guest",email:"guest-one@guest.testking.dev"}}})},
    "@/lib/security/password-screening":{screenPassword:async()=>passwordError},
    "@/lib/guest-access":access,"@/lib/exam":exam,"@/lib/presentation":{},"@/lib/analytics":{},"@/lib/colleges":{},
    "@/lib/race-data":{getAttemptRace:forbidden},"@/components/RaceReplay":stub,
    "@/components/ScoreCard":stub,"@/components/ResultReview":stub,"@/components/ShareResult":stub,"@/components/GuestClaim":stub,"@/components/CollegeCompare":stub,
  });
  const result=await page.default({params:Promise.resolve({attemptId:attempt}),searchParams:Promise.resolve({unsaved:"1"})});
  assert.equal(result.props.attemptId,attempt);
  assert.equal(result.props.next,`/results/${attempt}?unsaved=1`);
});


test('guest signup keeps the existing attempt untouched when password screening fails',async()=>{
 const fixture=setup('Choose a different password.');
 const result=await fixture.api.registerForMock(input);
 assert.equal(result.ok,false);assert.equal(fixture.calls.length,0);
});
