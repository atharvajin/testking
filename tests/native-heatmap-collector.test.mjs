import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(file,modules={},globals={}) {const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});const exports={};runInNewContext(outputText,{exports,require:n=>modules[n],process:{env:{}},console,...globals});return exports;}
const campaigns=load('../lib/campaigns.ts',{}, {URLSearchParams});
const analytics=load('../lib/site-analytics.ts');
const shared=load('../lib/first-party-heatmaps.ts',{'@/lib/site-analytics':analytics,'@/lib/campaigns':campaigns});
test('clean exam URLs retain their existing heatmap key without opening private routes',()=>{
 assert.equal(shared.heatmapStoragePath('/snap-mock-test'),'/exams/snap');
 assert.equal(shared.heatmapStoragePath('/mah-cet-mock-test'),'/exams/mah-cet');
 assert.equal(shared.heatmapStoragePath('/admin'),'/admin');
 assert.equal(analytics.analyticsPage('/snap-mock-test'),true);
 assert.equal(analytics.analyticsPage('/admin'),false);
});
const point={x:100,y:200,rx:5000,ry:5000,selector:'main>button:nth-of-type(1)',fixed:false,label:'Full length'};
const batch={visit:'12345678-1234-4234-8234-123456789abc',seq:1,path:'/exams',version:'layout-1',width:1440,height:2000,depth:50,duration:1000,exit:false,failures:0,points:[point]};
test('ingest validation rejects private routes, form data, hostile selectors, oversized points and identifiers',()=>{
 assert.equal(shared.validateHeatBatch(batch),true);
 for(const change of [{path:'/admin'},{path:'/exams?email=private'},{visit:'student@example.com'},{points:[{...point,value:'password'}]},{points:[{...point,selector:'input[value="secret"]'}]},{points:Array(26).fill(point)},{depth:Infinity},{version:'<script>'},{extra:'name'}])assert.equal(shared.validateHeatBatch({...batch,...change}),false);
 assert.equal(shared.viewportBucket(1366),1440);assert.equal(shared.heatReach([{depth:25,views:2},{depth:100,views:1}],50),33);
});
function harness({fail=false}={}){
 const calls=[],timeouts=[],intervals=[],events=new Map();let allowed=true;
 const add=(n,fn)=>events.set(n,fn),remove=n=>events.delete(n);
 const body={children:[]};
 class Element {constructor(privateElement=false){this.privateElement=privateElement;this.localName='button';this.parentElement=body;}closest(selector){if(selector.startsWith('form,'))return this.privateElement?this:null;return this;}getAttribute(){return 'Full length';}getBoundingClientRect(){return {left:100,top:100,width:200,height:44};}}
 const target=new Element();body.children=[target];
 const document={body,documentElement:{scrollHeight:2000},visibilityState:'visible',addEventListener:add,removeEventListener:remove};
 const window={addEventListener:add,removeEventListener:remove};window.self=window;window.top=window;
 const api=load('../lib/heatmap-collector.ts',{'@/lib/site-analytics':analytics,'@/lib/first-party-heatmaps':shared,'@/lib/campaigns':campaigns},{Element,document,window,innerWidth:1440,innerHeight:900,scrollY:0,navigator:{},localStorage:{getItem:()=>allowed?'accepted':'declined'},crypto:{randomUUID:()=>batch.visit},getComputedStyle:()=>({position:'static'}),AbortSignal,Date,setInterval:fn=>{intervals.push(fn);return 1;},clearInterval:()=>{},setTimeout:fn=>{timeouts.push(fn);return 1;},clearTimeout:()=>{},fetch:async(_url,init)=>{calls.push(JSON.parse(init.body));if(fail){fail=false;throw Error('ack lost');}return {ok:true};}});
 return {api,calls,timeouts,intervals,events,target,privateTarget:new Element(true),setAllowed:value=>{allowed=value;}};
}
const settle=()=>new Promise(setImmediate);
test('collector excludes form clicks, retries identical batches, and closes each visit once',async()=>{
 const h=harness({fail:true});const stop=h.api.startHeatmapCollector('/exams',()=>true);await settle();assert.equal(h.calls.length,1);
 h.timeouts.shift()();await settle();assert.equal(h.calls.length,2);assert.equal(h.calls[0].visit,h.calls[1].visit);assert.equal(h.calls[0].seq,h.calls[1].seq);assert.equal(h.calls[1].failures,1);
 h.events.get('click')({isTrusted:true,target:h.privateTarget,clientX:150,clientY:120});
 h.events.get('click')({isTrusted:true,target:h.target,clientX:150,clientY:120});
 h.events.get('pagehide')();await settle();stop();await settle();
 assert.equal(h.calls.filter(b=>b.exit).length,1);assert.equal(h.calls.at(-1).points.length,1);assert.equal(h.events.size,0);
});
test('withdrawal discards queued data and suppresses exit delivery',async()=>{
 const h=harness();const stop=h.api.startHeatmapCollector('/exams',()=>h.api.analyticsAllowed());await settle();
 const before=h.calls.length;h.setAllowed(false);h.intervals[0]();stop();await settle();assert.equal(h.calls.length,before);
});
