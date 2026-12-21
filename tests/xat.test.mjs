import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';
function load(file){const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});return exports;}
const parser=load('../lib/question-bank-parse.ts'),profiles=load('../lib/exam-profiles.ts'),analytics=load('../lib/analytics.ts');
const source=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
function fn(file,name){const sql=source(file),start=sql.search(new RegExp('create (?:or replace )?function '+name.replaceAll('.','\\.')+'\\('));assert.ok(start>=0,name);return sql.slice(start,sql.indexOf('$$;',start)+3);}
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const bankRows=()=>profiles.XAT_SECTIONS.flatMap(section=>Array.from({length:section.count},(_,i)=>({section_slug:section.slug,section_name:section.name,position:i+1,stem:`${section.slug} ${i+1}`,options:['A','B','C','D','E'],correct_index:4,difficulty:'medium'})));
test('XAT CSV preserves option E and rejects answer indices beyond the actual option count',()=>{
 const row=parser.parseCsvBank('section,question,option_a,option_b,option_c,option_d,option_e,answer\nGK,Question?,A,B,C,D,E,E').sections[0];
 assert.equal(row.options.length,5);assert.equal(row.correct_index,4);
 assert.throws(()=>parser.parseCsvBank('question,option_a,option_b,option_c,option_d,answer\nQuestion?,A,B,C,D,E'),/No complete questions|valid answer/);
 const normalized=profiles.normalizeBankSections([row],'xat');assert.equal(normalized[0].section_slug,'general-knowledge');
 assert.throws(()=>profiles.normalizeBankSections([row],'snap'),/four options/);
});
test('full XAT validation, timing boundaries and skip scenarios follow the selected edition',()=>{
 const rows=bankRows();assert.equal(profiles.validateXatPaper(rows,'full_length',2027,180).length,95);
 assert.throws(()=>profiles.validateXatPaper(rows.slice(1),'full_length',2027,180),/26/);
 assert.throws(()=>profiles.validateXatPaper(rows,'full_length',2027,60),/180/);
 const rules={exam_slug:'xat',year:2027,part1_seconds:10200,gk_seconds:600,free_skips:12,skip_penalty:.1};
 assert.equal(profiles.xatQuestionAllowed(rules,'general-knowledge',601),false);assert.equal(profiles.xatQuestionAllowed(rules,'general-knowledge',600),true);
 assert.equal(profiles.xatQuestionAllowed(rules,'decision-making',600),false);assert.equal(profiles.xatQuestionAllowed(rules,'decision-making',601),true);
 assert.equal(profiles.xatQuestionAllowed(rules,'general-knowledge',0),false);
 assert.equal(analytics.xatSkipWrongScenario(20,10,12,12,.1).delta,1.5);
 assert.equal(analytics.mockScoreMaximum({total_questions:95,correct_mark:1,score_breakdown:{maximum:75}}),75);
});
test('XAT database migration publishes five-option banks, isolates parts, scores GK separately and preserves old results',async()=>{
 const db=new PGlite();const exec=db.exec.bind(db);db.exec=async sql=>{try{return await exec(sql);}catch(error){error.message+=` [SQL starts: ${sql.slice(0,100)}; position: ${error.position}; where: ${error.where}; internal: ${error.internalQuery}; tail: ${sql.slice(-100)}]`;throw error;}};try{
 await db.exec(`create schema auth;create schema private;create role anon;create role authenticated;
 create function auth.uid() returns uuid language sql as $$select '${id(1)}'::uuid$$;
 create function private.require_admin() returns uuid language plpgsql as $$begin if current_setting('test.admin',true) is distinct from 'yes' then raise exception 'Admin verification required';end if;return auth.uid();end$$;
 create table public.exams(id uuid primary key default gen_random_uuid(),slug text unique,name text,tagline text,status text,total_questions integer,duration_minutes integer,correct_mark numeric,wrong_mark numeric,sort_order integer default 0);
 create table public.tests(id uuid primary key default gen_random_uuid(),exam_id uuid,slug text unique,name text,description text,status text,total_questions integer,duration_minutes integer,sort_order integer default 0,kind text default 'full',archived_at timestamptz,owner_id uuid,difficulty text default 'medium');
 create table public.sections(id uuid primary key default gen_random_uuid(),test_id uuid,name text,slug text,question_count integer,sort_order integer,unique(test_id,slug));
 create table public.questions(id uuid primary key default gen_random_uuid(),section_id uuid,position integer,stem text,options jsonb,correct_index integer,explanation text,topic text,difficulty text,is_reported boolean default false,reported_at timestamptz,question_type text,main_category text,sub_topic text,trap_details text,fastest_method text,exam_name text,unique(section_id,position),constraint questions_correct_index_check check(correct_index between 0 and 3));
 create table public.attempts(id uuid primary key default gen_random_uuid(),user_id uuid,test_id uuid,status text default 'in_progress',started_at timestamptz default now(),deadline_at timestamptz default now()+interval '180 minutes',submit_after timestamptz default now(),score numeric,correct_count integer,wrong_count integer,unattempted_count integer,total_questions integer,tab_switches integer default 0,last_question_id uuid);
 create table public.attempt_answers(attempt_id uuid,question_id uuid,selected_index integer,marked boolean,visited boolean,time_ms integer default 0,primary key(attempt_id,question_id),constraint selected_index_range check(selected_index between 0 and 3));
 create table private.attempt_content(attempt_id uuid primary key,test_name text,test_slug text,exam_name text,sections jsonb);
 create table public.question_banks(id uuid primary key,status text,mock_type text,parsed_sections jsonb,imported_test_id uuid,difficulty text,archived_at timestamptz);
 insert into public.exams(id,slug,name,status,total_questions,duration_minutes,correct_mark,wrong_mark) values('${id(97)}','snap','SNAP','live',60,60,1,-0.25);
 insert into public.tests(id,exam_id,slug,name,status) values('${id(95)}','${id(97)}','snap-mock-1','Retained SNAP mock','live');
 insert into public.tests(id,exam_id,slug,name,status) values('${id(98)}','${id(97)}','snap-mock-2','Old SNAP mock','live');
 insert into public.question_banks(id,status,mock_type,parsed_sections,imported_test_id) values('${id(96)}','imported','full_length','[]','${id(98)}');
 insert into public.attempts(id,user_id,test_id,status,score) values('${id(99)}','${id(1)}','${id(98)}','submitted',42);
 insert into private.attempt_content(attempt_id,sections) values('${id(99)}','[]');`);
 await db.exec(fn('20261202062839_harden_exam_attempts.sql','public.seed_mock'));
 await db.exec(fn('20261204103846_repair_admin_workflows.sql','private.admin_upload_question_bank'));
 const complete=source('20261205231542_complete_exam_workflows.sql');const patchStart=complete.indexOf('do $$');await db.exec(complete.slice(patchStart,complete.indexOf('end $$;',patchStart)+7));
 await db.exec(fn('20261205231542_complete_exam_workflows.sql','private.admin_publish_question_bank'));
 await db.exec(fn('20261207070024_security_checklist_core.sql','private.shuffle_attempt_options'));
 await db.exec(`create trigger shuffle_attempt_options before insert on private.attempt_content for each row execute function private.shuffle_attempt_options()`);
 await db.exec(fn('20261202090000_analytics_and_timing.sql','private.save_exam_progress'));
 await db.exec('begin;'+source('20261211010000_xat_exam_support.sql')+'commit;');
 const kept=(await db.query('select status,archived_at from public.tests where id=$1',[id(95)])).rows[0];assert.equal(kept.status,'live');assert.equal(kept.archived_at,null);
 const archived=(await db.query('select status,archived_at from public.tests where id=$1',[id(98)])).rows[0];assert.equal(archived.status,'coming_soon');assert.ok(archived.archived_at);
 assert.ok((await db.query('select archived_at from public.question_banks where id=$1',[id(96)])).rows[0].archived_at);
 const rows=bankRows();await db.query("insert into public.question_banks(id,status,mock_type,parsed_sections,exam_slug) values($1,'parsed','full_length',$2,'xat')",[id(2),JSON.stringify(rows)]);
 const details={exam_slug:'xat',exam_name:'XAT',test_slug:'xat-fixture',test_name:'XAT fixture',exam_year:2027,duration_minutes:180,correct_mark:1,wrong_mark:-.25,mock_type:'full_length',difficulty:'medium',difficulty_filter:'all'};
 await assert.rejects(db.query('select private.admin_publish_question_bank($1,$2)',[id(2),details]),/Admin verification/);
 await db.exec("select set_config('test.admin','yes',false)");
 const published=(await db.query('select private.admin_publish_question_bank($1,$2) result',[id(2),details])).rows[0].result;assert.equal(published.questionCount,95);
 const testId=published.testId;
 await db.query("insert into public.question_banks(id,status,mock_type,parsed_sections,exam_slug) values($1,'parsed','full_length',$2,'xat')",[id(4),JSON.stringify(rows.slice(1))]);
 await assert.rejects(db.query('select private.admin_publish_question_bank($1,$2)',[id(4),{...details,test_slug:'xat-incomplete'}]),/requires 26/);

 await db.query('insert into public.attempts(id,user_id,test_id,total_questions) values($1,$2,$3,95)',[id(3),id(1),testId]);
 const sections=(await db.query(`select jsonb_agg(jsonb_build_object('id',s.id,'slug',s.slug,'questions',(select jsonb_agg(to_jsonb(q)) from public.questions q where q.section_id=s.id))) sections from public.sections s where s.test_id=$1`,[testId])).rows[0].sections;
 await db.query('insert into private.attempt_content(attempt_id,sections) values($1,$2)',[id(3),JSON.stringify(sections)]);
 const content=(await db.query('select * from private.attempt_content where attempt_id=$1',[id(3)])).rows[0];assert.equal(content.exam_rules.free_skips,12);
 const main=content.sections.filter(s=>s.slug!=='general-knowledge').flatMap(s=>s.questions),gk=content.sections.find(s=>s.slug==='general-knowledge').questions;
 assert.ok(main.concat(gk).every(q=>q.options.length===5&&q.options[q.correct_index]==='E'));
 assert.equal((await db.query('select private.xat_question_open($1,$2) open',[id(3),gk[0].id])).rows[0].open,false);
 const invalidSave=(await db.query('select private.save_exam_progress($1,$2,0,null) result',[id(3),JSON.stringify([{question_id:gk[0].id,selected_index:gk[0].correct_index,marked:false,visited:true}])])).rows[0].result;
 assert.deepEqual(invalidSave.ignored_question_ids,[gk[0].id]);assert.equal((await db.query('select count(*) n from public.attempt_answers')).rows[0].n,0);
 await db.query("update public.attempts set started_at=clock_timestamp()-interval '171 minutes' where id=$1",[id(3)]);
 assert.equal((await db.query('select private.xat_question_open($1,$2) open',[id(3),gk[0].id])).rows[0].open,true);assert.equal((await db.query('select private.xat_question_open($1,$2) open',[id(3),main[0].id])).rows[0].open,false);
 for(const [i,q] of main.entries())if(i<60)await db.query('insert into public.attempt_answers(attempt_id,question_id,selected_index) values($1,$2,$3)',[id(3),q.id,i<50?q.correct_index:(q.correct_index+1)%5]);
 for(const [i,q] of gk.entries())await db.query('insert into public.attempt_answers(attempt_id,question_id,selected_index) values($1,$2,$3)',[id(3),q.id,i<10?q.correct_index:(q.correct_index+1)%5]);
 await db.query("update public.attempts set status='submitted',score=0 where id=$1",[id(3)]);
 const result=(await db.query('select score,score_breakdown from public.attempts where id=$1',[id(3)])).rows[0];assert.equal(Number(result.score),47.2);assert.equal(result.score_breakdown.gk_score,10);assert.equal(result.score_breakdown.maximum,75);assert.equal(result.score_breakdown.skip_penalty,.3);
 await db.query('update public.tests set exam_year=2026 where id=$1',[testId]);
 await db.query('insert into public.attempts(id,user_id,test_id,total_questions) values($1,$2,$3,95)',[id(5),id(1),testId]);
 await db.query('insert into private.attempt_content(attempt_id,sections) values($1,$2)',[id(5),JSON.stringify(sections)]);
 assert.equal((await db.query('select exam_rules from private.attempt_content where attempt_id=$1',[id(5)])).rows[0].exam_rules.free_skips,8);
 assert.equal((await db.query('select exam_rules from private.attempt_content where attempt_id=$1',[id(3)])).rows[0].exam_rules.free_skips,12);
 assert.equal(Number((await db.query('select score from public.attempts where id=$1',[id(99)])).rows[0].score),42);
 // Apply the staged migration only to this disposable, in-memory database.
 await db.exec(`alter table public.attempts add column submitted_at timestamptz;
 create table public.user_incorrect_questions(user_id uuid,question_id uuid,attempt_id uuid,test_id uuid,selected_index integer,correct_index integer,created_at timestamptz,question jsonb,unique(user_id,question_id,attempt_id));
 create table private.attempt_race_runs(attempt_id uuid,duration_ms integer,points jsonb,overflowed boolean);`);
 await db.exec(fn('20261202173821_fix_personalized_mock.sql','private.track_incorrect_questions'));
 await db.exec(fn('20261202173821_fix_personalized_mock.sql','private.create_personalized_mock'));
 await db.exec('create trigger track_incorrect_questions after update of status,user_id on public.attempts for each row execute function private.track_incorrect_questions()');
 await db.exec(fn('20261205081131_race_replay_and_question_timing.sql','private.get_attempt_race'));
 await db.exec('begin;'+source('20261216010000_historical_xat_mcq_practice.sql')+'commit;');
 assert.equal(Number((await db.query('select score from public.attempts where id=$1',[id(3)])).rows[0].score),47.2);
 assert.equal((await db.query('select exam_rules from private.attempt_content where attempt_id=$1',[id(3)])).rows[0].exam_rules.free_skips,12);
 for(const year of [2020,2021,2022,2023,2024]){
  const edition=profiles.xatEdition(year);
  const historical=profiles.XAT_SECTIONS.flatMap(section=>Array.from({length:edition.counts[section.slug]},(_,i)=>({section_slug:section.slug,section_name:section.name,position:i+1,stem:`Historical ${year} ${section.slug} ${i+1}`+(year===2023&&section.slug==='quantitative-aptitude-data-interpretation'&&i<3?' [[xat-award:2023]]':''),options:['A','B','C','D','E'],correct_index:0,difficulty:'medium'})));
  assert.equal(profiles.validateXatPaper(historical,'pyq',year,edition.minutes).length,year===2023?101:100);
  const bankId=id(200+year),attemptId=id(300+year);
  await db.query("insert into public.question_banks(id,status,mock_type,parsed_sections,exam_slug) values($1,'parsed','pyq',$2,'xat')",[bankId,JSON.stringify(historical)]);
  const metadata={...details,test_slug:`xat-${year}-fixture`,exam_year:year,mock_type:'pyq',duration_minutes:edition.minutes};
  await assert.rejects(db.query('select private.admin_publish_question_bank($1,$2)',[bankId,{...metadata,duration_minutes:edition.minutes-1}]),/minutes/);
  const published=(await db.query('select private.admin_publish_question_bank($1,$2) result',[bankId,metadata])).rows[0].result;
  assert.equal(published.questionCount,historical.length);
  await db.query('insert into public.attempts(id,user_id,test_id,total_questions) values($1,$2,$3,$4)',[attemptId,id(1),published.testId,historical.length]);
  const snapshot=(await db.query(`select jsonb_agg(jsonb_build_object('id',s.id,'slug',s.slug,'questions',(select jsonb_agg(to_jsonb(q)) from public.questions q where q.section_id=s.id))) sections from public.sections s where s.test_id=$1`,[published.testId])).rows[0].sections;
  await db.query('insert into private.attempt_content(attempt_id,sections) values($1,$2)',[attemptId,JSON.stringify(snapshot)]);
  const frozen=(await db.query('select * from private.attempt_content where attempt_id=$1',[attemptId])).rows[0];
  assert.equal(frozen.exam_rules.part1_seconds,edition.part1Minutes*60);assert.equal(frozen.exam_rules.gk_seconds,edition.finalMinutes*60);assert.equal(frozen.exam_rules.free_skips,8);
  if(year===2023){
   const awarded=frozen.sections.flatMap(s=>s.questions).filter(q=>q.stem.includes('[[xat-award:2023]]'));
   assert.equal(awarded.length,3);
   // One cancelled item left blank, one selected wrongly and one matching the
   // storage placeholder. All receive exactly the same one-mark award.
   for(const [i,q] of awarded.entries())if(i)await db.query('insert into public.attempt_answers(attempt_id,question_id,selected_index) values($1,$2,$3)',[attemptId,q.id,i===1?(q.correct_index+1)%5:q.correct_index]);
   await db.query("update public.attempts set status='submitted' where id=$1",[attemptId]);
   const scored=(await db.query('select * from public.attempts where id=$1',[attemptId])).rows[0];
   assert.equal(Number(scored.score),-3.5);assert.equal(scored.score_breakdown.awarded,3);assert.equal(scored.score_breakdown.maximum,76);assert.equal(scored.score_breakdown.main_wrong,0);assert.equal(scored.score_breakdown.main_skipped,73);
   assert.equal(scored.correct_count,3);assert.equal(scored.wrong_count,0);assert.equal(scored.unattempted_count,98);
   assert.equal(Number((await db.query('select count(*) n from public.user_incorrect_questions where attempt_id=$1',[attemptId])).rows[0].n),0);
   // A cancelled question cannot be recycled into ordinary concept practice,
   // whose generic grader has no historical full-credit rules.
   await db.query("insert into public.user_incorrect_questions(user_id,question_id,attempt_id,test_id,question) values($1,$2,$3,$4,$5)",[id(1),id(9996),attemptId,published.testId,JSON.stringify({id:id(9996),stem:'Deleted source question',topic:'CancelledOnly',difficulty:'medium'})]);
   const sectionId=(await db.query('select id from public.sections where test_id=$1 limit 1',[published.testId])).rows[0].id;
   await db.query("insert into public.questions(id,section_id,position,stem,options,correct_index,topic,difficulty) values($1,$2,999,'Unseen cancelled item [[xat-award:2023]]',$3,0,'CancelledOnly','medium')",[id(9997),sectionId,JSON.stringify(['A','B','C','D','E'])]);
   await assert.rejects(db.query('select private.create_personalized_mock($1,$2)',[[id(9996)],'Cancelled-only fixture']),/No new questions/);

  }
 }
 assert.equal((await db.query("select has_function_privilege('authenticated','private.xat_full_credit(jsonb)','execute') allowed")).rows[0].allowed,false);

 // Original-bank integration uses this disposable in-memory PostgreSQL only.
 const originals=JSON.parse(readFileSync(new URL('../data/xat-practice/manifest.json',import.meta.url),'utf8'));
 for(const [index,bank] of originals.banks.entries()){
  const rows=profiles.normalizeBankSections(parser.parseCsvBank(readFileSync(new URL('../data/xat-practice/'+bank.file,import.meta.url),'utf8')).sections,'xat');
  const bankId=id(7000+index),attemptId=id(8000+index);
  await db.query("insert into public.question_banks(id,status,mock_type,parsed_sections,exam_slug) values($1,'parsed',$2,$3,'xat')",[bankId,bank.mock_type,JSON.stringify(rows)]);
  const metadata={...details,test_slug:`xat-original-${bank.id.toLowerCase()}`,test_name:`Original ${bank.id}`,mock_type:bank.mock_type,duration_minutes:bank.duration_minutes,question_count:bank.question_count};
  const published=(await db.query('select private.admin_publish_question_bank($1,$2) result',[bankId,metadata])).rows[0].result;
  assert.equal(published.questionCount,bank.question_count);
  assert.deepEqual((await db.query('select private.admin_publish_question_bank($1,$2) result',[bankId,metadata])).rows[0].result,published,'retry returns the same mock');
  const paper=(await db.query('select * from public.tests where id=$1',[published.testId])).rows[0];
  assert.equal(paper.duration_minutes,bank.duration_minutes);
  assert.equal(paper.kind,{full_length:'full',sectional_sprint:'sprint',daily_practice:'daily'}[bank.mock_type]);
  await db.query('insert into public.attempts(id,user_id,test_id,total_questions) values($1,$2,$3,$4)',[attemptId,id(1),published.testId,bank.question_count]);
  const snapshot=(await db.query(`select jsonb_agg(jsonb_build_object('id',s.id,'slug',s.slug,'questions',(select jsonb_agg(to_jsonb(q) order by q.position) from public.questions q where q.section_id=s.id)) order by s.sort_order) sections from public.sections s where s.test_id=$1`,[published.testId])).rows[0].sections;
  await db.query('insert into private.attempt_content(attempt_id,sections) values($1,$2)',[attemptId,JSON.stringify(snapshot)]);
  const frozen=(await db.query('select * from private.attempt_content where attempt_id=$1',[attemptId])).rows[0];
  const questions=frozen.sections.flatMap(s=>s.questions);
  assert.equal(questions.length,bank.question_count);
  for(const q of questions){const source=rows.find(r=>r.stem===q.stem);assert.ok(source);assert.equal(q.options.length,5);assert.equal(q.options[q.correct_index],source.options[source.correct_index]);assert.equal(q.explanation,source.explanation);}
  const main=frozen.sections.filter(s=>s.slug!=='general-knowledge').flatMap(s=>s.questions),gk=frozen.sections.filter(s=>s.slug==='general-knowledge').flatMap(s=>s.questions);
  assert.equal(frozen.exam_rules.part1_seconds,bank.id==='F'?10200:main.length?bank.duration_minutes*60:0);
  assert.equal(frozen.exam_rules.gk_seconds,bank.id==='F'?600:gk.length?bank.duration_minutes*60:0);
  assert.equal(frozen.exam_rules.free_skips,bank.id==='F'?12:500);
  const first=main[0]??gk[0];
  await db.query('select private.save_exam_progress($1,$2,0,null)',[attemptId,JSON.stringify([{question_id:first.id,selected_index:first.correct_index,visited:true,marked:false}])]);
  await db.query('select private.save_exam_progress($1,$2,0,null)',[attemptId,JSON.stringify([{question_id:first.id,selected_index:null,visited:true,marked:false}])]);
  assert.equal((await db.query('select selected_index from public.attempt_answers where attempt_id=$1 and question_id=$2',[attemptId,first.id])).rows[0].selected_index,null,'clear replaces a saved answer');
  for(const group of [main,gk]){
   if(group===gk&&bank.id==='F')await db.query("update public.attempts set started_at=clock_timestamp()-interval '171 minutes' where id=$1",[attemptId]);
   const answers=group.slice(0,2).map((q,i)=>({question_id:q.id,selected_index:i?(q.correct_index+1)%5:q.correct_index,visited:true,marked:i===1}));
   await db.query('select private.save_exam_progress($1,$2,0,null)',[attemptId,JSON.stringify(answers)]);
  }
  await db.query("update public.attempts set status='submitted' where id=$1",[attemptId]);
  const scored=(await db.query('select score,score_breakdown,correct_count,wrong_count,unattempted_count from public.attempts where id=$1',[attemptId])).rows[0];
  const penalty=bank.id==='F'?(main.length-2-12)*.1:0;
  assert.ok(Math.abs(Number(scored.score)-(main.length>0?0.75-penalty:1))<1e-9,bank.id+' score');
  assert.equal(scored.score_breakdown.maximum,main.length||gk.length);
  assert.equal(scored.score_breakdown.gk_score,gk.length?1:0);
  assert.equal(scored.correct_count,(main.length?1:0)+(gk.length?1:0));
  assert.equal(scored.wrong_count,scored.correct_count);
  assert.equal(scored.unattempted_count,bank.question_count-2*scored.correct_count);
 }
 }finally{await db.close();}
});
