// Server-side fixture only. Answer-bearing CSVs are never shipped as public assets.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(path){const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});return exports;}
const parser=load('../lib/question-bank-parse.ts'),profiles=load('../lib/exam-profiles.ts');
const manifest=JSON.parse(readFileSync(new URL('../data/xat-practice/manifest.json',import.meta.url),'utf8'));
export const originalBanks=manifest.banks.map((bank,i)=>({...bank,id:`99000000-0000-4000-8000-${String(2000+i).padStart(12,'0')}`,key:bank.id,file_name:bank.file.split('/').at(-1),parsed_sections:profiles.normalizeBankSections(parser.parseCsvBank(readFileSync(new URL('../data/xat-practice/'+bank.file,import.meta.url),'utf8')).sections,'xat')}));
export function validateOriginal(rows,details){return profiles.validateXatPaper(rows,details.mock_type,details.exam_year,details.duration_minutes);}
