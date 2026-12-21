import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
test('dashboard aggregate scopes complete history to active non-guest owners',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
 create function private.ensure_active_user() returns void language plpgsql as $$begin if current_setting('test.active')<>'true' or current_setting('test.banned')='true' then raise exception 'Denied' using errcode='42501';end if;end$$;
 create function private.is_guest_user() returns boolean language sql as $$select current_setting('test.guest')='true'$$;
 grant usage on schema public,auth,private to authenticated;
 create table public.tests(id int primary key,name text,slug text);insert into tests values(1,'Fixture mock','fixture');
 create table public.attempts(id int,user_id uuid,test_id int,status text,score numeric,correct_count int,wrong_count int,total_questions int,started_at timestamptz,deadline_at timestamptz,session_id text);
 insert into attempts select n,'99000000-0000-4000-8000-000000000001',1,'submitted',1,1,0,3,now(),now(),null from generate_series(1,1205)n;
 insert into attempts values(2000,'99000000-0000-4000-8000-000000000001',1,'submitted',999,999,0,999,now(),now(),'dummy-session-excluded'),(2001,'99000000-0000-4000-8000-000000000002',1,'submitted',999,999,0,999,now(),now(),null),(2002,'99000000-0000-4000-8000-000000000001',1,'in_progress',null,null,null,3,now(),now(),null);
 set test.uid='99000000-0000-4000-8000-000000000001';set test.active='true';set test.banned='false';set test.guest='false';`);
 await db.exec(readFileSync(new URL('../supabase/migrations/20261213194315_dashboard_overview.sql',import.meta.url),'utf8'));
 await db.exec('set role authenticated');
 const read=async()=>(await db.query('select public.get_dashboard_overview() as value')).rows[0].value;
 const result=await read();assert.equal(result.completed,1205);assert.equal(result.total,3615);assert.equal(result.best,1);assert.equal(result.active.id,2002);
 await db.exec("set test.uid='99000000-0000-4000-8000-000000000002'");assert.equal((await read()).completed,1);
 for(const setting of ['active','banned','guest']){
  await db.exec("set test.active='true';set test.banned='false';set test.guest='false';");await db.exec(`set test.${setting}='${setting==='active'?'false':'true'}'`);await assert.rejects(read(),/Denied|Create an account/);
 }
 await db.exec('reset role;set role anon');await assert.rejects(read(),/permission denied/);
 }finally{await db.close();}
});
