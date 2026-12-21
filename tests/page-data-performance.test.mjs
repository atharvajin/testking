import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

function load(file, modules, globals={}) {
  const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
  const exports={};
  runInNewContext(outputText,{exports,require:name=>{if(name==="@/lib/question-media")return load("../lib/question-media.ts",{});if(!(name in modules))throw Error(name);return modules[name];},URLSearchParams,AbortSignal,AbortController,console,...globals});
  return exports;
}

test('Admin route handlers reuse their live account read without depending on React render caching',async()=>{
  let reads=0,level='aal2',banned=false,failed=false;
  const builder={select:()=>builder,eq:()=>builder,maybeSingle:async()=>{reads++;return {data:{is_admin:true,is_banned:banned},error:failed?{}:null};}};
  const client={from:()=>builder,auth:{getClaims:async()=>({data:{claims:{sub:'admin'}}}),mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level},error:null})}}};
  const server=load('../lib/supabase/server.ts',{
    '@/lib/server-diagnostics':{diagnosticFetch:()=>{}},react:{cache:fn=>fn},'next/headers':{cookies:async()=>({getAll:()=>[],set:()=>{}}),headers:async()=>({get:()=>null})},
    '@supabase/ssr':{createServerClient:()=>client},
  },{process:{env:{}}});
  const admin=load('../lib/admin-access.ts',{'@/lib/supabase/server':server});
  assert.equal(await admin.adminAccess(),null);
  assert.equal(reads,1,'only one profile request per handler');
  level='aal1';assert.equal(await admin.adminAccess(),403);
  banned=true;assert.equal(await admin.adminAccess(),401);
  banned=false;failed=true;await assert.rejects(admin.adminAccess(),/account status/);
  assert.equal(reads,4,'each request checks live access again');
});

test('attempt lists project summary fields while preserving owner, catalogue and history filters',async()=>{
  const calls=[];
  const builder={};
  for(const method of ['select','or','eq','order','in','returns'])builder[method]=(...args)=>{calls.push([method,...args]);return builder;};
  builder.then=resolve=>resolve({data:[{id:'saved',score_breakdown:{maximum:75}}],error:null});
  const api=load('../lib/queries.ts',{'@/lib/catalog':{},'@/lib/supabase/server':{getUser:async()=>({data:{user:{id:'student-a'}}}),createClient:async()=>({from:()=>builder})}});
  assert.equal((await api.getAttemptsForUser(['xat-paper']))[0].score_breakdown.maximum,75);
  const fields=calls.find(c=>c[0]==='select')[1];
  assert.doesNotMatch(fields,/\*/);
  for(const field of ['score_breakdown','deadline_at','tests(name,slug)'])assert.ok(fields.includes(field));
  assert.ok(calls.some(c=>c[0]==='eq'&&c[1]==='user_id'&&c[2]==='student-a'));
  assert.ok(calls.some(c=>c[0]==='in'&&c[1]==='test_id'&&c[2][0]==='xat-paper'));
  assert.ok(calls.some(c=>c[0]==='or'&&c[1].includes('dummy-session-')));
  assert.ok(calls.some(c=>c[0]==='order'&&c[1]==='started_at'));
  assert.equal(calls.some(c=>c[0]==='limit'),false);
  calls.length=0;assert.equal((await api.getAttemptsForUser([])).length,0);assert.equal(calls.length,0);
});

test('saved results start independent ranking and review reads together, after verifying ownership',async()=>{
  const started=[],filters=[];
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  let status='submitted',exists=true;
  const builder={select:()=>builder,eq:(...args)=>{filters.push(args);return builder;},maybeSingle:async()=>({data:exists?{id:'attempt',status}:null,error:null})};
  const client={from:table=>table==='attempts'?builder:{select:()=>({eq:async()=>{started.push('answers');await gate;return {data:[],error:null};}})},rpc:async name=>{started.push(name);await gate;return {data:null,error:name==='get_exam_content'?{}:null};}};
  const api=load('../app/results/[attemptId]/page.tsx',{
    'react/jsx-runtime':{},'next/link':{},'next/navigation':{notFound:()=>{throw Error('not-found');},redirect:()=>{throw Error('redirect');}},
    '@/lib/analytics':{},'@/lib/exam':{UUID:/.+/},'@/lib/presentation':{},'@/lib/colleges':{},
    '@/components/ScoreCard':{},'@/components/ResultReview':{},'@/components/ShareResult':{},'@/components/CollegeCompare':{},'@/components/GuestClaim':{},'@/components/RaceReplay':{},
    '@/lib/guest-access':{isGuest:()=>false},'@/lib/supabase/server':{createClient:async()=>client,getUser:async()=>({data:{user:{id:'owner'}}})},
    '@/lib/race-data':{getAttemptRace:async()=>{started.push('race');await gate;return null;}},
  });
  const props={params:Promise.resolve({attemptId:'attempt'}),searchParams:Promise.resolve({})};
  const result=api.default(props);
  const checked=assert.rejects(result,/question review/);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual([...started].sort(),['answers','attempt_standing','get_exam_content','race']);
  assert.ok(filters.some(([field,value])=>field==='user_id'&&value==='owner'));
  release();await checked;
  started.length=0;exists=false;await assert.rejects(api.default(props),/not-found/);assert.equal(started.length,0);
  exists=true;status='in_progress';await assert.rejects(api.default(props),/redirect/);assert.equal(started.length,0);
});

function heatmapFixture(initialData) {
  const states=[],effects=[],requests=[],intervals=[];
  let cursor=0;
  const jsx=(type,props)=>({type,props});
  const api=load('../components/AdminHeatmaps.tsx',{
    react:{useRef:()=>({current:null}),useState:initial=>{const i=cursor++;if(!(i in states))states[i]=initial;return [states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value;}];},useEffect:fn=>effects.push(fn)},
    'react/jsx-runtime':{jsx,jsxs:jsx},'@/components/ui/button':{Button:'Button'},'@/components/ui/field':{Field:'Field',FieldGroup:'FieldGroup',FieldLabel:'FieldLabel'},
    '@/lib/first-party-heatmaps':{HEATMAP_VERSION:'current',heatReach:()=>50,viewportBucket:()=>1440},
  },{fetch:async url=>{requests.push(url);return {ok:true,json:async()=>({...report,currentVersion:'current',checkedAt:'2026-12-13T00:00:00Z'})};},setInterval:fn=>{intervals.push(fn);return 1;},clearInterval:()=>{},document:{visibilityState:'visible',addEventListener:()=>{},removeEventListener:()=>{}}});
  const render=()=>{cursor=0;effects.length=0;return api.default({initialData,initialError:initialData?'':'Unavailable',initialSelection:{path:'/',version:'current',width:1440,days:7},initialCheckedAt:'2026-12-13T00:00:00Z'});};
  const flush=async()=>{effects.forEach(fn=>fn());await new Promise(resolve=>setImmediate(resolve));};
  return {render,flush,requests,intervals};
}
const report={pages:[{path:'/exams',version:'old',width:390}],totals:{views:12,clicks:5},scroll:[],clicks:[],health:{accepted:1,retries:0}};
function find(node,predicate){if(!node||typeof node!=='object')return null;if(predicate(node))return node;const children=node.props?.children;for(const child of Array.isArray(children)?children:[children]){const found=find(child,predicate);if(found)return found;}return null;}

test('heatmaps show the server report on first render and do not refetch on hydration or effect replay',async()=>{
  const h=heatmapFixture(report),tree=h.render();
  assert.ok(JSON.stringify(tree).includes('12'));
  assert.equal(find(tree,n=>n.props?.id==='hm-page').props.value,'/','filters match the report rather than the first discovered page');
  assert.equal(find(tree,n=>n.props?.id==='hm-width').props.value,1440);
  assert.equal(find(tree,n=>n.type==='Button').props.disabled,false);
  await h.flush();await h.flush();assert.equal(h.requests.length,0);
});

test('heatmap filter changes, manual refresh and visible auto refresh still request fresh private data',async()=>{
  const h=heatmapFixture(report);let tree=h.render();await h.flush();
  find(tree,n=>n.props?.id==='hm-period').props.onChange({target:{value:'30'}});
  tree=h.render();await h.flush();assert.ok(h.requests.at(-1).includes('days=30'));
  find(tree,n=>n.type==='Button').props.onClick();tree=h.render();await h.flush();assert.equal(h.requests.length,2);
  h.intervals.at(-1)();h.render();await h.flush();assert.equal(h.requests.length,3);
});

test('heatmaps retry a failed initial server read on the client',async()=>{
  const h=heatmapFixture(null);h.render();await h.flush();assert.equal(h.requests.length,1);
  const tree=h.render();assert.ok(JSON.stringify(tree).includes('12'));
});
