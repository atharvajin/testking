import { PGlite } from "../.verification/node_modules/@electric-sql/pglite/dist/index.js";
import { readFileSync, readdirSync } from "node:fs";
const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; grant usage on schema public,auth to anon,authenticated,service_role;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;`);
  await db.exec(readFileSync("supabase/schema.sql", "utf8"));
  const fix = "20261203150153_fix_recursive_admin_profile_policy.sql";
  for (const name of readdirSync("supabase/migrations").sort().filter(name => ["_harden_exam_attempts.sql", "_analytics_and_timing.sql", "_admin_system.sql", "_profiles_read_policy.sql"].some(suffix => name.endsWith(suffix))))
    await db.exec(readFileSync(`supabase/migrations/${name}`, "utf8"));
  const tests = readFileSync("supabase/admin-policy-tests.sql", "utf8");
  const setup = tests.slice(0, tests.indexOf("do $$ declare aid"));
  await db.exec(setup + `do $$ begin
    begin perform count(*) from public.exams; raise exception 'FAIL: recursion not reproduced';
    exception when sqlstate '42P17' then null; end;
    end $$; reset role; rollback;`);
  console.log("Reproduced the signed-in policy recursion before the fix.");
  await db.exec(readFileSync(`supabase/migrations/${fix}`, "utf8"));
  const result = await db.exec(tests);
  console.log(result.at(-1).rows[0].result);
} catch (error) {
  console.error("Admin policy check failed:", error.message, error.detail ?? "");
  process.exitCode = 1;
} finally { await db.close(); }
