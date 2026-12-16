import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(file){const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});return exports;}
const parser=load('../lib/question-bank-parse.ts'),profiles=load('../lib/exam-profiles.ts'),media=load('../lib/question-media.ts');

test('all five converted XAT banks pass the actual importer and edition validator without losing records',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../data/xat-pyq/image-manifest.json',import.meta.url),'utf8'));
 let total=0,awarded=0;const assets=new Set();
 for(const year of [2020,2021,2022,2023,2024]){
  const parsed=parser.parseCsvBank(readFileSync(new URL(`../data/xat-pyq/banks/XAT-${year}-PYQ.csv`,import.meta.url),'utf8'));
  const rows=profiles.validateXatPaper(parsed.sections,'pyq',year,profiles.xatEdition(year).minutes);
  assert.equal(rows.length,year===2023?101:100);assert.equal(manifest.filter(row=>row.year===year).length,rows.length);
  for(const row of rows){
   assert.equal(row.options.length,5);assert.equal(row.stem.includes('\ufffd'),false);
   const parts=media.questionMediaParts(row.stem).filter(part=>part.kind==='image');assert.ok(parts.length>0);
   assert.equal(row.stem.match(/\[\[xat-image:/g).length,parts.length,'every source clip is recognized');
   for(const part of parts){
    const file=new URL('../public'+part.src,import.meta.url);assert.ok(existsSync(file));
    if(!assets.has(part.src))assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),part.src.split('/').at(-1).replace('.webp',''));
    assets.add(part.src);
   }
   if(media.hasFullCredit(row.stem)){awarded++;assert.equal(year,2023);assert.equal(row.section_slug,'quantitative-aptitude-data-interpretation');}
  }
  if(year===2022)assert.ok(rows.some(row=>row.stem.includes('log(3x - 7) / sqrt(2x^2 - 7x + 6)')),'source PDF missing formula is restored explicitly');
  total+=rows.length;
 }
 assert.equal(total,501);assert.equal(awarded,3);assert.equal(assets.size,733);
});

test('full-credit CSV records cannot silently turn into a normal answer or another exam pattern',()=>{
 const header='section,question,option_a,option_b,option_c,option_d,option_e,answer\n';
 const marked='QADI,"Cancelled [[xat-award:2023]]",A,B,C,D,E,';
 const row=parser.parseCsvBank(header+marked+'FULL_CREDIT').sections[0];
 assert.throws(()=>parser.parseCsvBank(header+marked+'A'),/No complete|valid answer/);
 assert.throws(()=>parser.parseCsvBank(header+'QADI,Unmarked,A,B,C,D,E,FULL_CREDIT'),/No complete|valid answer/);
 assert.throws(()=>profiles.validateXatPaper([row],'sectional_sprint',2024,20),/Full credit/);
 assert.throws(()=>profiles.normalizeBankSections([row],'snap'),/Full credit/);
 assert.equal(profiles.validateXatPaper([row],'sectional_sprint',2023,20).length,1);
});
