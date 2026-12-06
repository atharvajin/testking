import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import ts from "typescript";
function setup({clipboardFails=false,cancelShare=false,native=true}={}){
 let cursor=0;const slots=[],calls={};
 const react={useRef:()=>{const i=cursor++;return slots[i]??=( {current:{showModal:()=>{calls.open=true;},close:()=>{calls.closed=true;}}});},useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],value=>{slots[i]=value;}];}};
 const navigator={clipboard:{writeText:async value=>{if(clipboardFails)throw Error("Denied");calls.copied=value;}}};
 if(native)navigator.share=async value=>{if(cancelShare)throw new DOMException("Canceled","AbortError");calls.shared=value;};
 const jsx=(type,props)=>({type,props});const modules={react,"react/jsx-runtime":{jsx,jsxs:jsx}};
 const {outputText}=ts.transpileModule(readFileSync(new URL("../components/ShareResult.tsx",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
 const exports={};runInNewContext(outputText,{exports,require:name=>modules[name],navigator,window:{location:{origin:"https://ilovemocks.example",pathname:"/results/attempt-id",search:"?unsaved=1"}},DOMException});
 const render=()=>{cursor=0;return exports.default({text:"My mock summary"});};
 function find(tree,type,label){if(!tree||typeof tree!=="object")return null;if(tree.type===type&&(!label||tree.props.children===label||tree.props.role===label))return tree;for(const child of [tree.props?.children].flat(Infinity)){const found=find(child,type,label);if(found)return found;}return null;}
 return {render,find,calls};
}
test("share dialog exposes a query-free result link and copies it separately from the summary",async()=>{
 const s=setup();s.find(s.render(),"button","Share this result").props.onClick();await new Promise(setImmediate);assert.equal(s.calls.open,true);
 let tree=s.render();assert.equal(s.find(tree,"input").props.value,"https://ilovemocks.example/results/attempt-id");await s.find(tree,"button","Copy link").props.onClick();await new Promise(setImmediate);assert.equal(s.calls.copied,"https://ilovemocks.example/results/attempt-id");assert.equal(s.find(s.render(),"p","status").props.children,"Result link copied.");
 await s.find(s.render(),"button","Share summary").props.onClick();await new Promise(setImmediate);assert.equal(s.calls.shared.text,"My mock summary");assert.equal(s.calls.shared.url,s.calls.copied);
});
test("copy failures leave a manual-copy instruction, native cancellation stays quiet, and summary copying works without native share",async()=>{
 const s=setup({clipboardFails:true,cancelShare:true});s.find(s.render(),"button","Share this result").props.onClick();await s.find(s.render(),"button","Copy link").props.onClick();await new Promise(setImmediate);assert.match(s.find(s.render(),"p","status").props.children,/copy it manually/);
 const canceled=setup({cancelShare:true});canceled.find(canceled.render(),"button","Share this result").props.onClick();await canceled.find(canceled.render(),"button","Share summary").props.onClick();await new Promise(setImmediate);assert.equal(canceled.find(canceled.render(),"p","status").props.children,"");
 const fallback=setup({native:false});fallback.find(fallback.render(),"button","Share this result").props.onClick();await fallback.find(fallback.render(),"button","Share summary").props.onClick();await new Promise(setImmediate);assert.equal(fallback.calls.copied,"My mock summary\nhttps://ilovemocks.example/results/attempt-id");
});
