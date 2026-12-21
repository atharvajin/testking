import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
const exports={};
runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/exam-collections.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});
const manifest=JSON.parse(readFileSync(new URL('../data/upcoming-exams/manifest.json',import.meta.url),'utf8'));
const exams=['cmat','mah-mba-cet','ssc-gd'].map(slug=>({id:slug,slug,name:slug,status:'live'}));
const kinds={full_length:'full',sectional_sprint:'sprint',daily_practice:'daily'};
const papers=manifest.banks.map(bank=>({id:bank.id,exam_id:bank.exam_slug,total_questions:bank.question_count,kind:kinds[bank.mock_type],status:'live'}));

test('public collections reflect the real 31-bank mix and never invent available PYQs',()=>{
 const collections=exports.publishedExamCollections(exams,papers);
 assert.equal(collections.length,3);
 assert.equal(collections.reduce((n,c)=>n+c.papers,0),31);
 assert.equal(collections.reduce((n,c)=>n+c.questions,0),740);
 assert.deepEqual(Array.from(collections,c=>c.papers),[11,10,10]);
 assert.deepEqual(Array.from(collections,c=>c.questions),[250,280,210]);
 for(const collection of collections){assert.equal(collection.full,1);assert.equal(collection.daily,5);assert.equal(collection.pyq,0);assert.ok(!exports.collectionDescription(collection).includes('previous-year'));}
 assert.equal(exports.collectionDescription(collections[0]),'1 full-length · 5 sectional · 5 daily practice');
});

test('unpublished exams, private practice and pending papers never inflate public availability',()=>{
 assert.equal(exports.publishedExamCollections(exams.map(e=>({...e,status:'coming_soon'})),papers).length,0);
 assert.equal(exports.publishedExamCollections(exams,papers.map(p=>({...p,status:'coming_soon'}))).length,0);
 assert.equal(exports.publishedExamCollections(exams,papers.map(p=>({...p,kind:'personalized'}))).length,0);
 assert.equal(exports.publishedExamCollections(exams,[]).length,0);
 const mixed=[...papers,{exam_id:'cmat',status:'live',kind:'pyq',total_questions:100},{exam_id:'cmat',status:'coming_soon',kind:'full',total_questions:999},{exam_id:'orphan',status:'live',kind:'full',total_questions:999}];
 const c=exports.publishedExamCollections(exams,mixed)[0];assert.equal(c.pyq,1);assert.equal(c.questions,350);assert.ok(exports.collectionDescription(c).includes('1 previous-year'));
});
