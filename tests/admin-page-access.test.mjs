import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

test('Admin page authorization is request-scoped and denies missing, student, banned and unverified accounts',async()=>{
 let account,level='aal2',failure=false,reads=0,assuranceReads=0;
 let memo=new Map();
 const modules={'server-only':{},react:{cache:fn=>()=>{if(!memo.has(fn))memo.set(fn,fn());return memo.get(fn);}},'next/navigation':{redirect:path=>{throw Error('redirect:'+path);}},'@/lib/supabase/server':{
  getUser:async()=>{reads++;if(failure)throw Error('Could not verify account status.');return {data:account};},
  createClient:async()=>({auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>{assuranceReads++;return {data:{currentLevel:level},error:null};}}}}),
 }};
 const {outputText}=ts.transpileModule(readFileSync(new URL('../lib/admin-page-access.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 const exports={};runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];}});
 const check=exports.requireAdminPage;
 account={user:null,profile:null};await assert.rejects(check('/admin/question-banks'),/redirect:\/login\?next=%2Fadmin%2Fquestion-banks/);
 memo.clear();account={user:{id:'student'},profile:{is_admin:false}};await assert.rejects(check('/admin'),/redirect:\/dashboard/);assert.equal(assuranceReads,0);
 memo.clear();account={user:{id:'banned'},profile:{is_admin:true,is_banned:true}};await assert.rejects(check('/admin'),/redirect:\/login/);
 memo.clear();account={user:{id:'admin-a'},profile:{is_admin:true}};level='aal1';await assert.rejects(check('/admin'),/redirect:\/account\/security/);
 memo.clear();level='aal2';const before=reads,mfaBefore=assuranceReads;
 const [a,b]=await Promise.all([check('/admin'),check('/admin/question-banks')]);assert.equal(a.user.id,'admin-a');assert.equal(b,a);assert.equal(reads,before+1);assert.equal(assuranceReads,mfaBefore+1);
 memo.clear();account={user:{id:'admin-b'},profile:{is_admin:true}};assert.equal((await check('/admin')).user.id,'admin-b','new requests never reuse another account');
 memo.clear();failure=true;await assert.rejects(check('/admin'),/account status/);
});

test('every Admin page has an explicit authorization gate before rendering private data',()=>{
 const root=new URL('../app/admin/',import.meta.url);
 function walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const path=new URL(entry.name+(entry.isDirectory()?'/':''),dir);if(entry.isDirectory())walk(path);else if(entry.name==='page.tsx'){const source=readFileSync(path,'utf8');assert.match(source,/await requireAdminPage\(/,path.pathname+' must have a page-level gate');}}}
 walk(root);
});
