import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import ts from "typescript";
function load(file,modules={},globals={}){
 const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 const exports={};runInNewContext(outputText,{exports,require:name=>modules[name],...globals});return exports;
}
const heatmap=load("../lib/heatmap.ts");
test("heatmaps exclude private and authentication routes, query strings and arbitrary paths",()=>{
 for(const path of ["/","/calendar","/exams","/exams/snap","/tests/snap-mock-1"])assert.equal(heatmap.heatmapPath(path),true);
 for(const path of ["/notebook","/login","/register","/reset-password","/admin","/results/abc","/exam/take/abc","/exams?email=private","https://external.example/","/tests/../../../login"])assert.equal(heatmap.heatmapPath(path),false);
});
test("positions are bounded and device groups follow responsive breakpoints",()=>{
 assert.equal(JSON.stringify(heatmap.heatmapPoint(390,2000,390,2000)),JSON.stringify({x:19,y:49}));
 assert.equal(heatmap.heatmapPoint(-1,0,390,2000),null);assert.equal(heatmap.heatmapPoint(1,1,0,0),null);
 assert.equal(heatmap.heatmapDevice(767),"mobile");assert.equal(heatmap.heatmapDevice(768),"tablet");assert.equal(heatmap.heatmapDevice(1024),"desktop");
 const batch={sessionId:"97000000-0000-4000-8000-000000000001",path:"/exams",device:"desktop",points:[{x:1,y:2}]};
 assert.equal(heatmap.validHeatmapBatch(batch),true);
 for(const patch of [{points:[{x:20,y:1}]},{points:[{x:1,y:2,text:"private"}]},{points:Array(26).fill({x:1,y:1})},{sessionId:"bad"},{device:"other"}])assert.equal(heatmap.validHeatmapBatch({...batch,...patch}),false);
});
test("click tracking batches positions, ignores sensitive controls, respects privacy signals and cleans up once",async()=>{
 let effect,interval;const events=new Map(),beacons=[];
 class Element {constructor(sensitive=false){this.sensitive=sensitive;}closest(){return this.sensitive?{}:null;}}
 const document={documentElement:{clientWidth:1200,scrollHeight:2000},visibilityState:"visible",addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name)};
 const window={innerWidth:1200,innerHeight:800,addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name)};
 const navigator={sendBeacon:(_url,body)=>{beacons.push(body);return true;}};
 const component=load("../components/HeatmapTracker.tsx",{react:{useEffect:fn=>{effect=fn;}},"next/navigation":{usePathname:()=>"/exams"},"@/lib/session":{getSessionId:()=>"97000000-0000-4000-8000-000000000001"},"@/lib/heatmap":heatmap},{window,document,navigator,Element,Blob,setInterval:fn=>{interval=fn;return 1;},clearInterval:()=>{}});
 component.default();let cleanup=effect();
 const click=events.get("click");click({isTrusted:true,target:new Element(true),pageX:10,pageY:20});click({isTrusted:false,target:new Element(),pageX:10,pageY:20});click({isTrusted:true,target:new Element(),pageX:600,pageY:1000});interval();events.get("pagehide")();cleanup();
 assert.equal(beacons.length,1);const batch=JSON.parse(await beacons[0].text());assert.equal(JSON.stringify(batch.points),JSON.stringify([{x:10,y:25}]));assert.equal(events.size,0);
 navigator.doNotTrack="1";component.default();assert.equal(effect(),undefined);assert.equal(events.size,0);
});
