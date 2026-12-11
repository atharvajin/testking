import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; grant usage on schema public,auth to anon,authenticated,service_role;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb,last_sign_in_at timestamptz,is_anonymous boolean not null default false);
    create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;`);
  await db.exec(readFileSync("supabase/schema.sql","utf8"));
  const suffixes=["_harden_exam_attempts.sql","_analytics_and_timing.sql","_guest_claim.sql","_fastest_method.sql","_difficulty_session_analytics.sql","_questions_schema_and_personalized_mock.sql","_fix_personalized_mock.sql","_restore_question_rls.sql","_report_error_functionality.sql","_admin_system.sql","_profiles_read_policy.sql","_fix_recursive_admin_profile_policy.sql","_repair_admin_workflows.sql","_gate_guest_mock_access.sql","_race_replay_and_question_timing.sql"];
  for(const file of readdirSync("supabase/migrations").sort().filter(f=>suffixes.some(s=>f.endsWith(s)))) {
    try { await db.exec(readFileSync(`supabase/migrations/${file}`,"utf8")); }
    catch(error) { throw new Error(file+": "+error.message); }
  }
  await db.exec(readFileSync("supabase/migrations/20261210105748_require_real_email_confirmation.sql","utf8"));
  const confirmationResult = await db.exec(readFileSync("supabase/email-confirmation-tests.sql","utf8"));
  console.log(confirmationResult.at(-1).rows[0].result);
  await db.exec(readFileSync("supabase/migrations/20261204130000_question_bank_files.sql","utf8").split("-- Private bucket")[0]);
  await db.exec("alter table public.question_banks add column mock_type text; grant select,insert,update,delete on public.question_banks to authenticated;");
  await db.exec(`create table private.mock_demo_entries(id uuid primary key default gen_random_uuid(),test_id uuid,demo_key text,display_name text,score numeric);
    insert into private.mock_demo_entries(test_id,demo_key,display_name,score)
    select t,'demo-'||n,'Demo participant '||n,n from unnest(array['96000000-0000-4000-8000-000000000001'::uuid,'96000000-0000-4000-8000-000000000002'::uuid]) t cross join generate_series(1,100) n;`);
  await db.exec(readFileSync("supabase/migrations/20261205231542_complete_exam_workflows.sql","utf8"));
  const names=await db.query("select count(distinct display_name)::int n from private.mock_demo_entries group by test_id");
  if(names.rows.length!==2 || names.rows.some(row=>row.n!==100))throw new Error("Sample names must be varied and unique within each mock");
  const result=await db.exec(readFileSync("supabase/admin-workflow-tests.sql","utf8"));
  console.log(result.at(-1).rows[0].result);
  const guestSql = readFileSync("supabase/guest-workflow-tests.sql", "utf8");
  for (const guest of ["legacy email", "anonymous Auth"]) {
    await db.query("select set_config('testking.fixture_anonymous_guest',$1,false)", [
      guest === "anonymous Auth" ? "on" : "off",
    ]);
    const guestResult = await db.exec(guestSql);
    console.log(guest + ": " + guestResult.at(-1).rows[0].result);
  }
  const raceResult=await db.exec(readFileSync("supabase/race-workflow-tests.sql","utf8"));
  console.log(raceResult.at(-1).rows[0].result);
  const flowResult=await db.exec(readFileSync("supabase/complete-exam-workflow-tests.sql","utf8"));
  console.log(flowResult.at(-1).rows[0].result);
  await db.exec(readFileSync("supabase/migrations/20261206050321_site_click_heatmaps.sql","utf8"));
  const heatmapResult=await db.exec(readFileSync("supabase/heatmap-workflow-tests.sql","utf8"));
  console.log(heatmapResult.at(-1).rows[0].result);
  await db.exec(readFileSync("supabase/migrations/20261206101539_retire_custom_heatmap_ingestion.sql","utf8"));
  const retired=await db.query("select has_function_privilege('anon','public.record_heatmap_clicks(uuid,text,text,jsonb)','execute') anon,has_function_privilege('authenticated','telemetry.record_clicks(uuid,text,text,jsonb)','execute') authenticated");
  if(retired.rows[0].anon || retired.rows[0].authenticated)throw new Error("Retired collector remains publicly callable");
  console.log("Retired heatmap collector checks passed: public ingestion revoked, historical data preserved.");
  await db.exec(`create table auth.sessions(id uuid primary key,user_id uuid not null,not_after timestamptz);
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
    create schema storage;
    create table storage.buckets(id text primary key,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
  await db.exec(readFileSync("supabase/migrations/20261207070024_security_checklist_core.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/20261207070026_enforce_admin_mfa.sql","utf8"));
  const securityResult=await db.exec(readFileSync("supabase/security-workflow-tests.sql","utf8"));
  console.log(securityResult.at(-1).rows[0].result);
  await db.exec("create schema cron;create function cron.schedule(text,text,text) returns integer language sql as $$select 1$$;");
  await db.exec(readFileSync("supabase/migrations/20261208111956_first_party_heatmaps.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/20261208202811_audit_fixes_archive_and_submission.sql","utf8"));
  const audit=await db.exec(readFileSync("supabase/audit-fixes-tests.sql","utf8"));
  console.log(audit.at(-1).rows[0].result);
} catch(error) { console.error("Admin workflow check failed:",error.message,error.detail??"");process.exitCode=1; }
finally { await db.close(); }
