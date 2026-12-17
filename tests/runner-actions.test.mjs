import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(file,modules={},globals={}){const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});const exports={};runInNewContext(outputText,{exports,require:n=>{if(!(n in modules))throw Error(n);return modules[n];},crypto,console,...globals});return exports;}
const drafts=load('../lib/answer-drafts.ts'),progress=load('../lib/progress.ts'),exam=load('../lib/exam.ts');
function setup(overrides={}){
 let cursor=0,effects=[],now=1000;const slots=[],calls=[];const storage=new Map(overrides.storage??[]);
 const useState=value=>{const i=cursor++;slots[i]??={value:typeof value==='function'?value():value};return [slots[i].value,v=>{slots[i].value=typeof v==='function'?v(slots[i].value):v;}];};
 const memo=(fn,deps)=>{const i=cursor++;if(!slots[i]||deps.some((d,j)=>d!==slots[i].deps[j]))slots[i]={value:fn(),deps};return slots[i].value;};
 const react={useState,useRef:v=>{const i=cursor++;slots[i]??={current:v};return slots[i];},useMemo:memo,useCallback:(fn,deps)=>memo(()=>fn,deps),useEffect:(fn,deps)=>{const i=cursor++;if(!slots[i]||deps.some((d,j)=>d!==slots[i].deps[j])){const old=slots[i];slots[i]={deps};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=fn();});}}};
 const api=load('../components/TestRunner.tsx',{
  "@/components/QuestionContent":{default:()=>null},"@/lib/exam-profiles":load("../lib/exam-profiles.ts"),react,'react/jsx-runtime':{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})},'next/navigation':{useRouter:()=>({replace:()=>{},refresh:()=>{}})},'@/lib/actions':{getAttemptClock:overrides.clock||(async()=>null),saveProgress:async(_id,rows)=>{calls.push(rows);return {ok:true};},submitAttempt:async()=>({ok:true})},'@/lib/race-data':{getAttemptRace:async()=>null},'@/lib/exam':exam,'@/lib/progress':progress,'@/components/RacePace':{default:()=>null},'@/lib/analytics':{formatDuration:()=>''},'@/lib/answer-drafts':drafts},
 {performance:{now:()=>now},Date,AbortSignal,fetch:async url=>{assert.match(url,/\/api\/attempts\/[^/]+\/clock$/);const clock=await(overrides.clock?.()??null);return {ok:Boolean(clock),json:async()=>({clock})};},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},navigator:{onLine:true},window:{addEventListener:()=>{},removeEventListener:()=>{}},document:{body:{style:{},classList:{add:()=>{},remove:()=>{}}},documentElement:{classList:{add:()=>{},remove:()=>{}}},addEventListener:()=>{},removeEventListener:()=>{}},setInterval:()=>1,clearInterval:()=>{},setTimeout:()=>1,clearTimeout:()=>{}});
 const q=id=>({id,position:1,stem:'Fixture question',options:['A','B','C','D'],topic:null,difficulty:'medium'});
 const props={attemptId:'00000000-0000-4000-8000-000000000999',testName:'Fixture',candidate:'Student',sections:[{id:'s',name:'Section',slug:'section',questions:[q('q1'),q('q2')]}],initialAnswers:{},initialMarked:{},initialVisited:{},initialTimeMs:{},totalDurationMs:600000,race:null,remainingSeconds:600,submitInSeconds:0,initialTabSwitches:0,lastQuestionId:null,correctMark:1,wrongMark:-.25,...overrides.props};
 const render=()=>{cursor=0;const tree=api.default(props);const pending=effects;effects=[];pending.forEach(f=>f());return tree;};
 const nodes=(tree)=>{const result=[];const walk=x=>{if(Array.isArray(x))return x.forEach(walk);if(!x||typeof x!=='object')return;result.push(x);walk(x.props?.children);};walk(tree);return result;};
 const text=x=>Array.isArray(x)?x.map(text).join(''):x?.props?text(x.props.children):typeof x==='string'?x:'';
 const button=label=>nodes(render()).find(x=>x.type==='button'&&text(x)===label);
 const palette=n=>nodes(render()).find(x=>x.type==='button'&&x.props['aria-label']?.startsWith('Question '+n+','));
 const option=n=>nodes(render()).filter(x=>x.type==='button'&&x.props.className?.startsWith('opt'))[n];
 render();render();render();
 return {render,button,palette,option,calls,storage,updateProps:next=>Object.assign(props,next),advance:()=>{now+=1000;},nodes};
}
const settle=()=>new Promise(setImmediate);

test('answers stay disabled until a fresh server clock has deducted the synchronization delay',async()=>{
 let finish;const pending=new Promise(resolve=>{finish=resolve;});
 const h=setup({props:{synchronizeClock:true},clock:()=>pending});
 assert.equal(h.button('Save & next').props.disabled,true);
 h.advance();finish({serverNow:'2026-12-09T00:00:00Z',deadlineAt:'2026-12-09T00:00:10Z'});
 await settle();h.render();await settle();h.render();
 assert.equal(h.button('Save & next').props.disabled,false);
 assert.ok(h.nodes(h.render()).some(node=>node.props.className?.includes('ex-clock')&&node.props.children==='00:09'));
});
test('Save & Next immediately turns green; revisiting and clearing removes the committed answer',async()=>{
 const h=setup();await settle();h.option(2).props.onClick();assert.match(h.palette(1).props.className,/st-na/);
 h.advance();h.button('Save & next').props.onClick();assert.match(h.palette(1).props.className,/st-a/);
 h.palette(1).props.onClick();h.button('Clear response').props.onClick();assert.doesNotMatch(h.palette(1).props.className,/st-a(?: |$)/);
 await settle();await settle();const writes=h.calls.flat().filter(r=>r.question_id==='q1');assert.equal(writes.at(-1).selected_index,null);
 assert.equal(h.button('Questions'),undefined);
});

test('a different attempt waits for its own clock before enabling answers',async()=>{
 let finish;let calls=0;const pending=new Promise(resolve=>{finish=resolve;});
 const h=setup({props:{synchronizeClock:true},clock:()=>++calls===1?Promise.resolve({serverNow:'2026-12-09T00:00:00Z',deadlineAt:'2026-12-09T00:10:00Z'}):pending});
 await settle();h.render();h.render();assert.equal(h.button('Save & next').props.disabled,false);
 h.updateProps({attemptId:'00000000-0000-4000-8000-000000000998'});
 h.render();h.render();assert.equal(h.button('Save & next').props.disabled,true);
 finish({serverNow:'2026-12-09T00:00:00Z',deadlineAt:'2026-12-09T00:01:00Z'});
 await settle();h.render();h.render();assert.equal(h.button('Save & next').props.disabled,false);
});
test('Mark for review saves the current selection and advances; Save removes its review mark',async()=>{
 const h=setup();await settle();h.option(1).props.onClick();h.advance();h.button('Mark for review & next').props.onClick();
 assert.match(h.palette(1).props.className,/st-am/);assert.equal(h.palette(2).props['aria-current'],'step');
 await settle();await settle();assert.equal(h.calls.flat().filter(r=>r.question_id==='q1').at(-1).selected_index,1);
 h.palette(1).props.onClick();h.button('Save & next').props.onClick();assert.doesNotMatch(h.palette(1).props.className,/st-am/);
});

test('XAT locks future and expired parts while allowing the fifth option in GK',async()=>{
 const sections=[{id:'main',slug:'decision-making',name:'Decision Making',questions:[{id:'q1',stem:'Main question',options:['A','B','C','D','E'],position:1}]},{id:'gk',slug:'general-knowledge',name:'General Knowledge',questions:[{id:'q2',stem:'GK question',options:['A','B','C','D','E'],position:1}]}];
 const rules={exam_slug:'xat',year:2027,part1_seconds:10200,gk_seconds:600,free_skips:12,skip_penalty:.1};
 const main=setup({props:{sections,examRules:rules,remainingSeconds:10800,totalDurationMs:10800000}});await settle();
 assert.equal(main.palette(1).props.disabled,false);assert.equal(main.palette(2).props.disabled,true);main.palette(2).props.onClick();assert.equal(main.palette(1).props['aria-current'],'step');assert.equal(main.button('End test').props.disabled,true);
 const gk=setup({props:{sections,examRules:rules,remainingSeconds:590,totalDurationMs:10800000}});await settle();gk.render();
 assert.equal(gk.palette(1).props.disabled,true);assert.equal(gk.palette(2).props.disabled,false);assert.equal(gk.palette(2).props['aria-current'],'step');
 gk.option(4).props.onClick();gk.button('Save response').props.onClick();await settle();await settle();assert.equal(gk.calls.flat().filter(row=>row.question_id==='q2').at(-1).selected_index,4);
});

test('XAT server clock refresh cannot restore an expired Part 1 cursor over GK',async()=>{
 const sections=[{id:'main',slug:'decision-making',name:'Decision Making',questions:[{id:'q1',stem:'Main question',options:['A','B','C','D','E'],position:1}]},{id:'gk',slug:'general-knowledge',name:'General Knowledge',questions:[{id:'q2',stem:'GK question',options:['A','B','C','D','E'],position:1}]}];
 const examRules={exam_slug:'xat',year:2027,part1_seconds:10200,gk_seconds:600,free_skips:12,skip_penalty:.1};
 const h=setup({props:{sections,examRules,lastQuestionId:'q1',remainingSeconds:590,totalDurationMs:10800000}});await settle();h.render();
 assert.equal(h.palette(2).props['aria-current'],'step');
 h.storage.set('testking:progress:v1:00000000-0000-4000-8000-000000000999',JSON.stringify({rows:[],drafts:{},tabs:0,lastQuestionId:'q1'}));
 h.updateProps({sections:structuredClone(sections),examRules:{...examRules},initialTimeMs:{},remainingSeconds:580});
 h.render();h.render();h.render();
 assert.equal(h.palette(2).props['aria-current'],'step');
 assert.equal(h.palette(1).props.disabled,true);
 assert.equal(h.button('End test').props.disabled,false);
});

test('XAT resumes an unsaved fifth-option draft without silently confirming it',async()=>{
 const key='testking:progress:v1:00000000-0000-4000-8000-000000000999';
 const sections=[{id:'main',slug:'decision-making',name:'Decision Making',questions:[{id:'q1',stem:'Main question',options:['A','B','C','D','E'],position:1}]}];
 const h=setup({props:{sections},storage:[[key,JSON.stringify({rows:[],drafts:{q1:4},tabs:0,lastQuestionId:'q1'})]]});await settle();h.render();
 assert.match(h.option(4).props.className,/is-on/);assert.doesNotMatch(h.palette(1).props.className,/st-a(?: |$)/);
 h.button('Save response').props.onClick();await settle();await settle();
 assert.equal(h.calls.flat().filter(row=>row.question_id==='q1').at(-1).selected_index,4);
});
