import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';
function load(path, modules = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url),'utf8'), { compilerOptions: { module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX } });
  const exports = {};runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},console,Date,Intl,Map,Set,crypto:globalThis.crypto});return exports;
}
const calendar=load('../lib/exam-calendar.ts');
const planner=load('../lib/planner.ts',{'@/lib/exam-calendar':calendar});
const today='2026-12-11', uid=n=>'92000000-0000-4000-8000-'+String(n).padStart(12,'0');
const context={exams:[{slug:'snap',name:'SNAP',sections:['English'],available:true},{slug:'xat',name:'XAT',sections:['Decision Making','GK'],available:true},{slug:'neet',name:'NEET',sections:['Core concepts'],available:false}],papers:[{id:uid(1),exam:'snap',slug:'snap-mock-1',name:'SNAP 1',kind:'full',minutes:60},{id:uid(2),exam:'xat',slug:'xat-mock-1',name:'XAT 1',kind:'full',minutes:180}],attempts:[],mistakes:[{exam:'xat',topic:'Decision Making'},{exam:'xat',topic:'Decision Making'},{exam:'snap',topic:'Percentages'}],historyAvailable:true,mistakesAvailable:true};
const state=()=>({preferences:{targets:[{slug:'xat',date:'2027-01-03'},{slug:'snap',date:'2026-12-26'}],minutes:60,days:[0,1,2,3,4,5,6]},tasks:[],revision:0});
const task=()=>({id:uid(3),exam:'xat',date:today,title:'DM revision',kind:'revision',minutes:25,reason:'Added by you.',completed:false});

test('planner validates real dates, exam boundaries, bounded tasks and account payloads',()=>{
  assert.equal(planner.validDate('2026-02-30'),false);assert.equal(planner.validDate('2028-02-29'),true);
  assert.equal(planner.validatePlanner(state(),context.exams,today).preferences.minutes,60);
  for(const bad of [{...state(),preferences:{...state().preferences,days:[]}},{...state(),preferences:{...state().preferences,targets:[{slug:'unknown',date:''}]}},{...state(),tasks:[{...task(),title:''}]},{...state(),tasks:[{...task(),date:'2026-02-30'}]},{...state(),tasks:Array.from({length:85},(_,i)=>({...task(),id:uid(100+i)}))},{...state(),tasks:[task(),task()]}])assert.throws(()=>planner.validatePlanner(bad,context.exams,today));
});

test('weekly generation separates exams, respects budget/days/dates and preserves existing tasks',()=>{
  let n=50;const first=planner.generateWeek(state(),context,planner.weekStart(today),today,()=>uid(n++));
  assert.ok(first.length>0);assert.ok(first.every(task=>task.date>=today));
  for(const date of new Set(first.map(task=>task.date)))assert.ok(first.filter(task=>task.date===date).reduce((sum,task)=>sum+task.minutes,0)<=60);
  assert.ok(!first.some(task=>task.exam==='xat'&&task.kind==='mock'));
  assert.ok(first.some(task=>task.exam==='xat'&&task.title.includes('Decision Making')));
  const next=planner.generateWeek({...state(),tasks:first},context,planner.weekStart(today),today,()=>uid(n++));assert.equal(next.length,first.length);
  const long={...state(),preferences:{targets:[{slug:'xat',date:'2027-01-03'}],minutes:180,days:[1]}};
  const monday=planner.generateWeek(long,context,'2026-12-14',today,()=>uid(n++));assert.equal(monday[0].kind,'mock');assert.equal(monday[0].minutes,180);assert.ok(monday.every(task=>task.date==='2026-12-14'));
  const past={...state(),preferences:{...state().preferences,targets:[{slug:'snap',date:'2026-12-10'}]}};assert.throws(()=>planner.generateWeek(past,context,planner.weekStart(today),today,()=>uid(n++)),/future target/);
});

test('resume ignores expired attempts and automatic completion uses IST and task creation time',()=>{
  const attempts=[{id:uid(4),testId:uid(2),exam:'xat',status:'in_progress',deadline:'2026-12-10T00:00:00Z'},{id:uid(5),testId:uid(1),exam:'snap',status:'submitted',submittedAt:'2026-12-10T20:00:00Z'}];
  const data={...context,attempts};assert.equal(planner.activeAttempt(data,'xat',Date.parse(today)),undefined);
  const mock={...task(),exam:'snap',kind:'mock',sourceId:uid(1)};assert.equal(planner.taskCompleted(mock,data),true);
  assert.equal(planner.taskCompleted({...mock,createdAt:'2026-12-11T04:00:00Z'},data),false);
  assert.equal(planner.taskLink({...task(),kind:'mock',sourceId:uid(2)},data,Date.parse(today)).href,'/tests/xat-mock-1');
  assert.equal(planner.taskLink({...task(),kind:'mock',sourceId:uid(1)},data,Date.parse(today)),null);
  assert.equal(planner.taskLink({...task(),kind:'review'},data,Date.parse(today)).href,'/notebook?exam=xat');
  assert.equal(planner.taskLink({...task(),kind:'practice'},data,Date.parse(today)).href,'/notebook?exam=xat');
  assert.equal(planner.taskLink({...task(),kind:'practice'},{...data,mistakes:[]},Date.parse(today)),null);
});

test('missing history does not become zero performance or fabricate full mock recommendations',()=>{
  const data={...context,historyAvailable:false,mistakesAvailable:false};assert.equal(planner.weakTopics(data,'xat').length,0);
  let n=90;const tasks=planner.generateWeek({...state(),preferences:{...state().preferences,minutes:180}},data,planner.weekStart(today),today,()=>uid(n++));assert.ok(tasks.every(task=>task.kind!=='mock'));
});

test('planner save uses authenticated owner and revision matching; conflicts and failures remain errors',async()=>{
  let owner={id:uid(10),email:'student@example.invalid'},written,filters=[],error=null,found=true;
  const builder={insert:row=>{written=row;return builder;},update:row=>{written=row;return builder;},eq:(key,value)=>{filters.push([key,value]);return builder;},select:()=>builder,maybeSingle:async()=>({error,data:found?{revision:3}:null})};
  const api=load('../lib/planner-actions.ts',{'@/lib/supabase/server':{getUser:async()=>({data:{user:owner}}),createClient:async()=>({from:()=>builder})},'@/lib/guest-access':load('../lib/guest-access.ts'),'@/lib/planner-data':{getPlannerExams:async()=>({exams:context.exams})},'@/lib/exam-calendar':{indiaToday:()=>today},'@/lib/planner':planner});
  const input={...state(),revision:2,user_id:uid(999)};assert.equal((await api.savePlanner(input)).ok,true);assert.equal(written.user_id,owner.id);assert.deepEqual(filters,[['user_id',owner.id],['revision',2]]);
  found=false;assert.match((await api.savePlanner(input)).error,/another tab/);error={code:'500'};assert.match((await api.savePlanner(input)).error,/not saved/);
  owner={id:uid(11),is_anonymous:true};assert.match((await api.savePlanner(input)).error,/Sign in/);
});

test('planner database isolates accounts, banned/revoked sessions and prevents reassignment',async()=>{
  const db=new PGlite();try{
    await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;create table auth.users(id uuid primary key);create table public.profiles(id uuid primary key,is_banned boolean default false);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('qa.uid',true),'')::uuid$$;
    create function private.session_is_active() returns boolean language sql as $$select current_setting('qa.active',true)='yes'$$;
    grant usage on schema auth,private to authenticated;grant select on public.profiles to authenticated;
    insert into auth.users values('${uid(10)}'),('${uid(11)}');insert into public.profiles(id) select id from auth.users;`);
    await db.exec(readFileSync(new URL('../supabase/migrations/20261211074519_study_planner.sql',import.meta.url),'utf8'));
    await db.exec(`select set_config('qa.uid','${uid(10)}',false);select set_config('qa.active','yes',false);set role authenticated;insert into public.study_plans(user_id) values('${uid(10)}');`);
    assert.equal((await db.query('select * from public.study_plans')).rows.length,1);
    await db.exec(`select set_config('qa.uid','${uid(11)}',false)`);assert.equal((await db.query('select * from public.study_plans')).rows.length,0);
    await assert.rejects(db.exec(`insert into public.study_plans(user_id) values('${uid(10)}')`),/row-level security/);
    await db.exec(`select set_config('qa.uid','${uid(10)}',false)`);await assert.rejects(db.exec(`update public.study_plans set user_id='${uid(11)}'`),/row-level security/);
    await db.exec(`select set_config('qa.active','no',false)`);assert.equal((await db.query('select * from public.study_plans')).rows.length,0);
    await db.exec(`reset role;update public.profiles set is_banned=true where id='${uid(10)}';select set_config('qa.active','yes',false);set role authenticated;`);assert.equal((await db.query('select * from public.study_plans')).rows.length,0);
    await db.exec('reset role;set role anon;');await assert.rejects(db.query('select * from public.study_plans'),/permission denied/);
  }finally{await db.close();}
});


test('planner task controls save completion and rescheduling, and keep prior data after a failed save',async()=>{
  const slots=[];let cursor=0,fail=false;
  const react={useState:initial=>{const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return [slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];},useEffect:()=>{}};
  const jsx=(type,props)=>({type,props});
  const names=items=>Object.fromEntries(items.map(name=>[name,name]));
  const {default:View}=load('../components/StudyPlanner.tsx',{'react':react,'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':{default:'Link'},'lucide-react':names(['ArrowLeft','ArrowRight','CalendarDays','Check','Clock3','Pencil','Plus','Settings2','Trash2']),'@/components/ui/button':{Button:'Button'},'@/components/ui/input':{Input:'Input'},'@/components/ui/field':names(['Field','FieldGroup','FieldLabel','FieldSet','FieldLegend']),'@/components/ui/alert':names(['Alert','AlertDescription','AlertTitle']),'@/lib/planner-actions':{},'@/lib/exam-calendar':calendar,'@/lib/planner':planner});
  const initial={...state(),revision:1,tasks:[task()]};
  const props={initialState:initial,context,planError:null,initialToday:today,save:async input=>fail?{ok:false,error:'Synthetic failure'}:{ok:true,state:{...input,revision:input.revision+1}}};
  const render=()=>{cursor=0;return View(props);};
  const nodes=tree=>!tree?[]:Array.isArray(tree)?tree.flatMap(nodes):typeof tree==='object'?[tree,...nodes(tree.props?.children)]:[];
  let tree=render();let checkbox=nodes(tree).find(node=>node.type==='input'&&node.props.type==='checkbox');await checkbox.props.onChange();tree=render();assert.equal(slots[0].tasks[0].completed,true);
  fail=true;checkbox=nodes(tree).find(node=>node.type==='input'&&node.props.type==='checkbox');await checkbox.props.onChange();tree=render();assert.equal(slots[0].tasks[0].completed,true);assert.ok(nodes(tree).some(node=>node.type==='AlertDescription'&&node.props.children==='Synthetic failure'));
  fail=false;const edit=nodes(tree).find(node=>node.props?.['aria-label']==='Edit DM revision');edit.props.onClick();tree=render();const editor=nodes(tree).find(node=>typeof node.type==='function'&&node.props?.task);await editor.props.onSave({...task(),date:'2026-12-12'});assert.equal(slots[0].tasks[0].date,'2026-12-12');assert.equal(slots[0].revision,3);
});
