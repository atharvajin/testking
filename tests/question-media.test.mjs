import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/question-media.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});
const token=`[[xat-image:2024/${'a'.repeat(64)}.webp:1200:640]]`;
test('question clips preserve surrounding text and expose intrinsic image dimensions',()=>{
 const parts=exports.questionMediaParts('Read this. '+token+' Choose the original source option.');
 assert.equal(parts.length,3);assert.equal(parts[0].text,'Read this. ');assert.equal(parts[1].src,`/question-assets/xat/2024/${'a'.repeat(64)}.webp`);assert.equal(parts[1].width,1200);assert.equal(parts[1].height,640);assert.equal(parts[2].text,' Choose the original source option.');
 assert.equal(exports.questionMediaParts(token+token).filter(part=>part.kind==='image').length,2);
 assert.equal(exports.questionMediaParts(token).length,1,'Repeated parsing does not retain regex state');
});
test('question image syntax cannot introduce external hosts, traversal, markup or oversized images',()=>{
 for(const value of ['<img src=x onerror=alert(1)>',token.replace('2024/','../../'),token.replace('2024/','https://evil.test/'),token.replace('.webp','.svg'),token.replace(':1200:640',':9999:640'),token.replace(':1200:640',':1200:99999'),token.replace('2024/','2019/')]) {
  assert.equal(exports.hasQuestionMedia(value),false);assert.equal(exports.questionMediaParts(value)[0].text,value);
 }
});


test('cancelled XAT questions receive the same review outcome for every selection',()=>{
 for(const selectedIndex of [null,0,1,2,3,4])assert.equal(exports.reviewOutcome({stem:'Original '+exports.XAT_FULL_CREDIT,selectedIndex,correct_index:0}),'correct');
 assert.equal(exports.reviewOutcome({stem:'Ordinary question',selectedIndex:null,correct_index:0}),'skipped');
 assert.equal(exports.reviewOutcome({stem:'Ordinary question',selectedIndex:1,correct_index:0}),'wrong');
});
