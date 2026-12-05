import { PGlite } from "../.verification/node_modules/@electric-sql/pglite/dist/index.js";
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
  const result=await db.exec(readFileSync("supabase/admin-workflow-tests.sql","utf8"));
  console.log(result.at(-1).rows[0].result);
  const guestResult=await db.exec(readFileSync("supabase/guest-workflow-tests.sql","utf8"));
  console.log(guestResult.at(-1).rows[0].result);
  const raceResult=await db.exec(readFileSync("supabase/race-workflow-tests.sql","utf8"));
  console.log(raceResult.at(-1).rows[0].result);
} catch(error) { console.error("Admin workflow check failed:",error.message,error.detail??"");process.exitCode=1; }
finally { await db.close(); }
