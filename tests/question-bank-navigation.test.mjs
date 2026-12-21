import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
test('successful uploads return from later bank pages to the newest records once',()=>{
 for(const [afterUploadHref,ok,expected] of [['/admin/question-banks',true,'replace'],[undefined,true,'refresh'],['/admin/question-banks',false,null]]){
  const effects=[],calls=[],state={ok};const exports={};
  const jsx=(type,props)=>({type,props});
  const modules={react:{useActionState:()=>[state,()=>{},false],useState:v=>[v,()=>{}],useRef:current=>({current}),useEffect:fn=>effects.push(fn)},'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'fragment'},'next/navigation':{useRouter:()=>({refresh:()=>calls.push(['refresh'])})},'@/lib/question-bank-actions':{},'@/lib/mock-types':{DIFFICULTIES:['easy','medium','hard']},'@/components/CreateMockFromBank':{},'@/components/ArchiveBankButton':{}};
  modules['next/link']={};modules['@/lib/practice-exams']={BANK_EXAMS:[{slug:'snap',name:'SNAP',options:4}]};
  const {outputText}=ts.transpileModule(readFileSync(new URL('../components/QuestionBankManager.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
  runInNewContext(outputText,{exports,window:{location:{replace:href=>calls.push(['replace',href])}},require:name=>{if(!(name in modules))throw Error(name);return modules[name];}});
  exports.QuestionBankManager({banks:[],uploadOnly:true,afterUploadHref});effects.forEach(fn=>fn());effects.forEach(fn=>fn());
  assert.equal(calls.length,expected?1:0);if(expected)assert.equal(calls[0][0],expected);
 }
});
