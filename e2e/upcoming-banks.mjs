// Isolated provider fixture: never runs against a hosted Supabase project.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(path){const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});return exports;}
const parser=load('../lib/question-bank-parse.ts'),profiles=load('../lib/practice-exams.ts');
export const practiceProfiles=profiles.PRACTICE_EXAMS;
const manifest=JSON.parse(readFileSync(new URL('../data/upcoming-exams/manifest.json',import.meta.url),'utf8'));
export const upcomingBanks=manifest.banks.map((bank,i)=>({...bank,id:`99000000-0000-4000-8000-${String(50000+i).padStart(12,'0')}`,key:bank.id,file_name:bank.file.split('/').at(-1),parsed_sections:profiles.normalizePracticeSections(parser.parseCsvBank(readFileSync(new URL('../data/upcoming-exams/'+bank.file,import.meta.url),'utf8')).sections,bank.exam_slug)}));
export function validateUpcoming(rows,d){return profiles.validatePracticePaper(rows,d.exam_slug,d.mock_type,Number(d.exam_year),Number(d.duration_minutes),Number(d.correct_mark),Number(d.wrong_mark));}
