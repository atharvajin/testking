import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';
const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/campaigns.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,URLSearchParams});
test('campaign labels exclude other query data and collapse unknown sources instead of retaining identities',()=>{
 assert.equal(exports.campaignFromSearch('?q=private'),undefined);
 assert.equal(JSON.stringify(exports.campaignFromSearch('?utm_source=Google&utm_medium=CPC&utm_campaign=snap-winter&utm_content=secret&email=student@example.com')),JSON.stringify({source:'google',medium:'cpc',campaign:'snap-winter'}));
 const redacted=exports.campaignFromSearch('?utm_source=student@example.com&utm_medium=unknown&utm_campaign=user@example.com');
 assert.equal(JSON.stringify(redacted),JSON.stringify({source:'other',medium:'other',campaign:''}));
 assert.equal(exports.validCampaign({...redacted,email:'private'}),false);assert.equal(exports.validCampaign({...redacted,campaign:'x'.repeat(65)}),false);
});
test('campaign ingestion deduplicates retries, keeps direct visits, enforces admin-only reports and prunes totals',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create schema telemetry;grant usage on schema telemetry to anon,authenticated;create schema private;create schema cron;create function private.require_admin() returns void language plpgsql as $$begin if current_setting('audit.admin',true) is distinct from 'true' then raise exception 'Administrator access required' using errcode='42501';end if;end$$;create function cron.schedule(text,text,text) returns integer language sql as $$select 1$$;create table public.exams(slug text);create table public.tests(slug text,owner_id uuid,kind text,status text);`);
  for(const file of ['20261208111956_first_party_heatmaps.sql','20261212041000_consented_campaign_summaries.sql'])await db.exec(readFileSync(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
  const batch={visit:'00000000-0000-4000-8000-000000000001',seq:1,path:'/',version:'audit',width:1440,height:3000,depth:25,duration:1000,exit:false,failures:0,points:[],campaign:{source:'google',medium:'cpc',campaign:'snap-winter'}};
  const ingest=async body=>(await db.query('select public.ingest_heatmap($1::jsonb,$2) as result',[JSON.stringify(body),'a'.repeat(64)])).rows[0].result;
  assert.equal((await ingest(batch)).ok,true);await ingest(batch);await ingest({...batch,seq:2});
  assert.equal(Number((await db.query('select visits from telemetry.campaign_daily')).rows[0].visits),1);
  const {campaign,...direct}=batch;await ingest({...direct,visit:'00000000-0000-4000-8000-000000000002'});
  assert.equal(Number((await db.query('select sum(views) as n from telemetry.hm_pages')).rows[0].n),2);
  await assert.rejects(ingest({...batch,seq:3,campaign:{...campaign,campaign:'student@example.com'}}),/Invalid campaign/);
  await db.exec('set role anon');await assert.rejects(db.query('select * from telemetry.campaign_daily'),/permission denied/);await assert.rejects(db.query('select public.campaign_summary(7)'),/permission denied/);
  await db.exec('reset role;set role authenticated');await assert.rejects(db.query('select public.campaign_summary(7)'),/Administrator access required/);
  await db.exec("reset role;set audit.admin='true';set role authenticated");assert.equal((await db.query('select public.campaign_summary(7) as rows')).rows[0].rows[0].visits,1);
  await assert.rejects(db.query('select public.campaign_summary(365)'),/Invalid period/);
  await db.exec("reset role;update telemetry.campaign_daily set day=current_date-40;select telemetry.prune_campaigns()");assert.equal((await db.query('select count(*)::integer as n from telemetry.campaign_daily')).rows[0].n,0);
 }finally{await db.close();}
});
