import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

test('narrow captcha fits, resizing invalidates its token, and cleanup stops callbacks',async()=>{
  const node={clientWidth:260},renders=[],removed=[],tokens=[],failures=[];
  let effect,resize,disconnected=false,refs=0;
  const hooks={
    useRef:value=>({current:refs++===0?node:value}),
    useState:()=>[false,value=>failures.push(value)],
    useEffect:fn=>{effect=fn;},
  };
  const exports={};
  const {outputText}=ts.transpileModule(readFileSync(new URL('../components/Captcha.tsx',import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX},
  });
  runInNewContext(outputText,{
    exports,require:name=>({react:hooks,'react/jsx-runtime':{jsx:()=>null,jsxs:()=>null},'@/lib/captcha':{TURNSTILE_SITE_KEY:'public-key'}}[name]),
    window:{turnstile:{render:(element,options)=>{renders.push(options);return String(renders.length);},remove:id=>removed.push(id)}},
    ResizeObserver:class{constructor(callback){resize=callback;}observe(){}disconnect(){disconnected=true;}},
  });
  exports.default({onToken:value=>tokens.push(value)});
  const cleanup=effect();
  await Promise.resolve();
  assert.equal(renders[0].size,'compact');
  renders[0].callback('first-proof');assert.equal(tokens.at(-1),'first-proof');
  node.clientWidth=440;resize();
  assert.equal(renders[1].size,'flexible');assert.equal(tokens.at(-1),'');
  assert.deepEqual(removed,['1']);
  node.clientWidth=460;resize();assert.equal(renders.length,2);
  renders[1]['error-callback']();assert.equal(failures.at(-1),true);
  renders[1].callback('new-proof');assert.equal(failures.at(-1),false);
  renders[1]['expired-callback']();assert.equal(tokens.at(-1),'');
  cleanup();assert.equal(disconnected,true);assert.deepEqual(removed,['1','2']);
  const count=tokens.length;renders[1].callback('late-proof');assert.equal(tokens.length,count);
});
