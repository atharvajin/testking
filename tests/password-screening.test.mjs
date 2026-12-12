import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import ts from 'typescript';
function setup(fetch){const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/security/password-screening.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:n=>n==='node:crypto'?{createHash}:{},fetch,AbortSignal});return exports;}
test('screening sends only a five-character prefix, requests padding and rejects a breached suffix',async()=>{
 const password='dummy-password-only';const hash=createHash('sha1').update(password).digest('hex').toUpperCase();let request;
 const api=setup(async(url,options)=>{request={url,options};return {ok:true,text:async()=>hash.slice(5)+':42\r\n'+'A'.repeat(35)+':0'};});
 assert.match(await api.screenPassword(password),/data breach/);
 assert.equal(request.url,'https://api.pwnedpasswords.com/range/'+hash.slice(0,5));
 assert.equal(request.options.headers['Add-Padding'],'true');assert.equal(request.options.redirect,'error');
 assert.ok(!JSON.stringify(request).includes(password));assert.ok(!JSON.stringify(request).includes(hash));
});
test('padding is not a breached password and unavailable or malformed responses cannot silently pass',async()=>{
 const password='dummy-password-only';const suffix=createHash('sha1').update(password).digest('hex').toUpperCase().slice(5);
 assert.equal(await setup(async()=>({ok:true,text:async()=>suffix+':0'})).screenPassword(password),null);
 for(const fetch of [async()=>({ok:false}),async()=>{throw Error('network');},async()=>({ok:true,text:async()=>'<html>error</html>'}),async()=>({ok:true,text:async()=>''})])assert.match(await setup(fetch).screenPassword(password),/unavailable/);
});
