import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

test('race ghosts and correct-answer timing survive shuffled options without matching changed papers',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create schema auth; create schema private; create role anon; create role authenticated;
   create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
   create function private.ensure_active_user() returns void language sql as $$ select $$;
   create function private.is_guest_user() returns boolean language sql as $$ select false $$;
   create table auth.users(id uuid primary key,email text,is_anonymous boolean default false);
   create table public.tests(id uuid primary key,slug text);
   create table public.attempts(id uuid primary key,user_id uuid,test_id uuid,total_questions integer,status text,score numeric,started_at timestamptz,deadline_at timestamptz,submitted_at timestamptz,session_id text);
   create table public.attempt_answers(attempt_id uuid,question_id uuid,selected_index integer,time_ms integer);
   create table private.attempt_content(attempt_id uuid primary key,sections jsonb);`);
  const migration=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
  await db.exec(migration('20261205081131_race_replay_and_question_timing.sql'));
  await db.exec(migration('20261208135252_compare_races_independent_of_option_order.sql'));
  const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
  const paper=(options,correct=options.indexOf('B'),stem='Question')=>[{id:id(10),questions:[{id:id(11),stem,options,correct_index:correct}]}];
  const current=paper(['A','B','C']),shuffled=paper(['C','A','B']);
  await db.query('insert into auth.users(id,email) values ($1,$2),($3,$4)',[id(1),'one@example.invalid',id(2),'two@example.invalid']);
  for(const [n,user,score,snapshot] of [[21,1,null,current],[22,2,8,shuffled],[23,1,7,shuffled],[24,2,100,paper(['C','A','B'],0)]]){
   const start=n===21?'2026-12-08T10:00:00Z':'2026-12-07T10:00:00Z';
   await db.query(`insert into public.attempts values ($1,$2,$3,1,$4,$5,$6::timestamptz,$6::timestamptz+interval '1 hour',$7::timestamptz,null)`,[id(n),id(user),id(9),n===21?'in_progress':'submitted',score,start,n===21?null:'2026-12-07T10:10:00Z']);
   await db.query('insert into private.attempt_content values ($1,$2)',[id(n),JSON.stringify(snapshot)]);
   await db.query(`insert into private.attempt_race_runs values ($1,$2,600000,false)`,[id(n),JSON.stringify([[0,0],[n*1000,1]])]);
  }
  // The latest real student's submission supplies timings; the changed older paper cannot win the ghost race.
  await db.query(`update public.attempts set submitted_at='2026-12-07T10:11:00Z' where id=$1`,[id(22)]);
  await db.query('insert into public.attempt_answers values ($1,$2,2,42000)',[id(22),id(11)]);
  await db.query(`select set_config('test.uid',$1,false)`,[id(1)]);
  const {rows:[{race}]}=await db.query('select private.get_attempt_race($1) race',[id(21)]);
  assert.deepEqual(race.topper.points,[[0,0],[22000,1]]);
  assert.deepEqual(race.personalBest.points,[[0,0],[23000,1]]);
  assert.equal(race.questionTimes[0].averageMs,42000);assert.equal(race.questionTimes[0].samples,1);
  const key=async snapshot=>(await db.query('select private.race_paper_key($1) k',[JSON.stringify(snapshot)])).rows[0].k;
  assert.deepEqual(await key(current),await key(shuffled));
  assert.notDeepEqual(await key(current),await key(paper(['A','B','C'],0)));
  assert.notDeepEqual(await key(current),await key(paper(['A','B','C'],1,'Edited question')));
  await assert.rejects(db.query('select private.get_attempt_race($1)',[id(22)]),/Attempt not found/);
 }finally{await db.close();}
});
