import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source=readFileSync(new URL('../lib/security/site-origin.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const site='https://ilovemocks.in';
const preview='https://dev.ilovemocks.in';
function origin(env={},incoming={}) {
  const exports={};
  const headers=new Headers(incoming);
  runInNewContext(outputText,{exports,process:{env:{NODE_ENV:'production',...env}},require:name=>{
    if(name==='next/headers')return {headers:async()=>headers};
    if(name==='@/lib/public-routes')return {SITE_URL:site};
    throw Error('Unexpected import: '+name);
  }});
  return exports.siteOrigin();
}

test('auth callbacks select only the canonical host for Vercel preview by default',async()=>{
  assert.equal(await origin({VERCEL_ENV:'preview'}),preview);
  assert.equal(await origin({VERCEL_ENV:'preview',NEXT_PUBLIC_SITE_URL:site},{origin:site}),preview);
});
test('known production hosts work and obsolete configured origins are ignored',async()=>{
  assert.equal(await origin({VERCEL_ENV:'production'},{origin:site}),site);
  assert.equal(await origin({VERCEL_ENV:'production'},{host:'testking-one.vercel.app'}),'https://testking-one.vercel.app');
  assert.equal(await origin({VERCEL_ENV:'production',NEXT_PUBLIC_SITE_URL:'https://testking.com'},{origin:'https://testking.com'}),site);
  assert.equal(await origin({VERCEL_ENV:'production'},{origin:preview}),site);
});
test('loopback origins are kept for local development only',async()=>{
  assert.equal(await origin({NODE_ENV:'development'},{origin:'http://localhost:3100'}),'http://localhost:3100');
  assert.equal(await origin({VERCEL_ENV:'production'},{origin:'http://localhost:3100'}),site);
});
