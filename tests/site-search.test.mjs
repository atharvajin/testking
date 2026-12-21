import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
const exports={};const filtering={};runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/search-results.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:filtering});
const modules={'@/lib/search-results':filtering,'@/lib/guides':{guides:[{slug:'xat-syllabus',title:'XAT syllabus',description:'Exam topics',blocks:[{h:'Verbal ability',items:['Reading comprehension']}]}]},'@/lib/public-routes':{GUIDE_PATHS:{'xat-syllabus':'/xat-syllabus'},examMockPath:slug=>'/'+slug+'-mock-test'}};
modules['@/lib/practice-exams']={PRACTICE_EXAMS:[{slug:'cmat',name:'CMAT',year:2027,notice:'CMAT practice pattern',sections:[{name:'Innovation & Entrepreneurship',topics:['Business models']}]}]};
runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/site-search.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:n=>modules[n]});
test('site search finds public guides and workspace destinations without including unpublished papers',()=>{
 const exams=[{slug:'xat',name:'XAT',status:'live'},{slug:'hidden',name:'Hidden',status:'draft'}];
 const tests=[{slug:'xat-1',name:'XAT Mock 1',status:'live',total_questions:95,duration_minutes:180},{slug:'draft',name:'XAT draft secret',status:'draft'}];
 assert.equal(exports.searchSite('READING comprehension',exams,tests)[0].href,'/xat-syllabus');
 const xat=exports.searchSite('xat',exams,tests);assert.ok(xat.some(r=>r.href==='/xat-mock-test'));assert.ok(xat.some(r=>r.href==='/tests/xat-1'));assert.ok(!JSON.stringify(xat).includes('secret'));assert.ok(!JSON.stringify(xat).includes('terms'));
 assert.equal(exports.searchSite('planner',exams,tests)[0].href,'/planner');
 for(const query of ['', '   ', '[.*+?','no-match-xyz'])assert.equal(exports.searchSite(query,exams,tests).length,0);
});
