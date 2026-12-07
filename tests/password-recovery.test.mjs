import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function callback({ expired=false, banned=false }={}) {
  let claimed=false, signedOut=false;
  const supabase={auth:{exchangeCodeForSession:async()=>({error:expired?{message:"Expired"}:null}),getUser:async()=>({data:{user:{id:"student"}}}),signOut:async()=>{signedOut=true;}},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_banned:banned},error:null})})})})};
  const modules={"next/server":{NextResponse:{redirect:url=>url.href}},"@/lib/supabase/server":{createClient:async()=>supabase},"@/lib/exam":{safeNext:value=>value==="/reset-password"?value:"/dashboard"},"@/lib/guest-claim":{completeGuestClaim:async()=>{claimed=true;return "/results/guest";}}};
  const {outputText}=ts.transpileModule(readFileSync(new URL("../app/auth/callback/route.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  const exports={};runInNewContext(outputText,{exports,require:name=>modules[name],URL});
  return {get:exports.GET,claimed:()=>claimed,signedOut:()=>signedOut};
}
test("recovery links reach the password form without consuming a pending guest claim",async()=>{
  const c=callback();assert.equal(await c.get({url:"https://testking.example/auth/callback?code=recovery&next=/reset-password"}),"https://testking.example/reset-password");assert.equal(c.claimed(),false);
});
test("expired recovery links return to recovery and banned accounts remain blocked",async()=>{
  const expired=callback({expired:true});assert.equal(await expired.get({url:"https://testking.example/auth/callback?code=expired&next=/reset-password"}),"https://testking.example/forgot-password?expired=1");
  const banned=callback({banned:true});assert.equal(await banned.get({url:"https://testking.example/auth/callback?code=recovery&next=/reset-password"}),"https://testking.example/login?blocked=1");assert.equal(banned.signedOut(),true);
});
