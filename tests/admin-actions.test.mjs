import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
function load(file, modules) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"), { compilerOptions: { module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022 } });
  const exports={};
  runInNewContext(outputText,{ exports,require:name=>{if(!(name in modules))throw new Error(name);return modules[name];},console:{error:()=>{}} });
  return exports;
}
const { UUID }=load("../lib/exam.ts",{});
function setup() {
  const calls=[],invalidations=[];
  let response={data:null,error:null};
  let user={id:"91000000-0000-4000-8000-000000000001"};
  const api=load("../lib/admin-actions.ts",{
    "next/server":{after:()=>{}},
    "next/navigation":{redirect:path=>{throw new Error("redirect:"+path);}},
    "next/cache":{revalidatePath:path=>invalidations.push(path),revalidateTag:tag=>invalidations.push(tag)},
    "@/lib/catalog":{CATALOG_TAG:"catalog"},
    "@/lib/exam":{UUID},
    "@/lib/supabase/server":{getUser:async()=>({data:{user}}),createClient:async()=>({rpc:async(name,args)=>{calls.push({name,args});return response;}})},
  });
  return {api,calls,invalidations,setResponse:value=>{response=value;},setUser:value=>{user=value;}};
}
test("admin actions reject malformed targets before issuing a database call",async()=>{
  const s=setup();
  for(const id of [null,"bad",{},42])assert.equal((await s.api.toggleBlockUser(id,true)).ok,false);
  assert.equal((await s.api.resolveReportedQuestion(0)).ok,false);
  assert.equal((await s.api.resolveReportedQuestion(1.5)).ok,false);
  assert.equal((await s.api.uploadQuestionBank([])).ok,false);
  assert.equal(s.calls.length,0);
});
test("block and unblock preserve the requested state and surface database denials",async()=>{
  const s=setup(),id="91000000-0000-4000-8000-000000000002";
  assert.equal((await s.api.toggleBlockUser(id,false)).ok,true);
  assert.equal(s.calls[0].name,"admin_set_user_blocked");
  assert.equal(s.calls[0].args.p_blocked,false);
  s.setResponse({data:null,error:{code:"42501",message:"Administrator access required."}});
  assert.equal((await s.api.toggleBlockUser(id,true)).error,"Administrator access required.");
});
test("admin loading sends unauthenticated users to login and rejects non-admins",async()=>{
  const s=setup();s.setUser(null);
  await assert.rejects(s.api.getAdminDashboard(),/redirect:\/login\?next=\/admin/);
  s.setUser({id:"student"});s.setResponse({data:null,error:{code:"42501",message:"denied"}});
  await assert.rejects(s.api.getAdminDashboard(),/redirect:\/account\/security/);
});
test("successful uploads invalidate public catalog while failed imports preserve it",async()=>{
  const s=setup();s.setResponse({data:null,error:{code:"P0001",message:"Invalid question bank."}});
  assert.equal((await s.api.uploadQuestionBank({sections:[]})).ok,false);
  assert.equal(s.invalidations.length,0);
  s.setResponse({data:{testId:"test"},error:null});
  assert.equal((await s.api.uploadQuestionBank({sections:[]})).ok,true);
  assert.ok(s.invalidations.includes("catalog"));
  assert.ok(s.invalidations.includes("/admin"));
  assert.ok(s.invalidations.includes("/exams"));
});
