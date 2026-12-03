// Isolated PostgreSQL validation; never connects to Supabase or exports exam content.
import { PGlite } from "../.verification/node_modules/@electric-sql/pglite/dist/index.js";
import { readFileSync, readdirSync } from "node:fs";

const db = new PGlite();
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    grant usage on schema public,auth to anon,authenticated,service_role;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
    $$;
  `);
  await db.exec(readFileSync("supabase/schema.sql", "utf8"));
  await db.exec(`
    insert into auth.users(id,email) values('60000000-0000-4000-8000-000000000001','legacy@example.invalid');
    insert into public.exams(id,slug,name,status) values('60000000-0000-4000-8000-000000000002','legacy','Legacy exam','live');
    insert into public.tests(id,exam_id,slug,name,total_questions) values('60000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000002','legacy','Legacy test',1);
    insert into public.sections(id,test_id,name,slug,question_count,sort_order) values('60000000-0000-4000-8000-000000000004','60000000-0000-4000-8000-000000000003','Legacy section','legacy',1,0);
    insert into public.questions(id,section_id,position,stem,options,correct_index) values('60000000-0000-4000-8000-000000000005','60000000-0000-4000-8000-000000000004',1,'Synthetic legacy question','["A","B","C","D"]',0);
    insert into public.attempts(id,user_id,test_id,status,score,correct_count,wrong_count,unattempted_count)
      values('60000000-0000-4000-8000-000000000006','60000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000003','submitted',1,1,0,0);
    insert into public.attempt_answers(attempt_id,question_id,selected_index) values('60000000-0000-4000-8000-000000000006','60000000-0000-4000-8000-000000000005',0);
  `);
  await db.exec(`
    insert into public.attempts(id,user_id,test_id,status,score,correct_count,wrong_count,unattempted_count)
      values('60000000-0000-4000-8000-000000000007','60000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000003','submitted',-0.25,0,1,0);
    insert into public.attempt_answers(attempt_id,question_id,selected_index)
      values('60000000-0000-4000-8000-000000000007','60000000-0000-4000-8000-000000000005',1);
  `);
  const migration = readdirSync("supabase/migrations").find((name) => name.endsWith("_harden_exam_attempts.sql"));
  if (!migration) throw new Error("Hardening migration not found.");
  await db.exec(readFileSync(`supabase/migrations/${migration}`, "utf8"));
  const { rows: legacy } = await db.query(`
    select a.score,a.total_questions,jsonb_array_length(c.sections->0->'questions') as snapshot_questions,
      (select count(*) from public.attempt_answers where attempt_id=a.id) as answer_count
    from public.attempts a join private.attempt_content c on c.attempt_id=a.id
    where a.id='60000000-0000-4000-8000-000000000006'
  `);
  if (Number(legacy[0]?.score) !== 1 || legacy[0].total_questions !== 1 || legacy[0].snapshot_questions !== 1 || Number(legacy[0].answer_count) !== 1)
    throw new Error("Migration changed a legacy score, lost an answer, or failed to snapshot existing content.");
  console.log("Existing attempts, scores and answers are preserved by migration backfill.");
  for (const name of readdirSync("supabase/migrations").sort().filter((name) => name > migration)) {
    await db.exec(readFileSync(`supabase/migrations/${name}`, "utf8"));
  }
  const { rows: backfill } = await db.query("select question->>'stem' as stem from public.user_incorrect_questions where attempt_id='60000000-0000-4000-8000-000000000007'");
  if (backfill[0]?.stem !== "Synthetic legacy question") throw new Error("Legacy mistake was not backfilled from its snapshot.");
  await db.exec(`delete from auth.users where id='60000000-0000-4000-8000-000000000001'; delete from public.exams where id='60000000-0000-4000-8000-000000000002';`);
  const result = await db.exec(readFileSync("supabase/tests.sql", "utf8"));
  console.log(result.at(-1).rows[0].result);
  const practice = await db.exec(readFileSync("supabase/personalized-tests.sql", "utf8"));
  console.log(practice.at(-1).rows[0].result);
  const ranking = await db.exec(readFileSync("supabase/ranking-tests.sql", "utf8"));
  console.log(ranking.at(-1).rows[0].result);
  const { rows } = await db.query("select count(*)::integer as users from auth.users");
  if (rows[0].users !== 0) throw new Error("Synthetic fixtures were not rolled back.");
  console.log("Baseline schema, migration, RLS, deadlines, snapshots, scoring and quota checks passed.");
} catch (error) {
  console.error("Database check failed:", error.message, error.detail ?? "", error.position ?? "");
  process.exitCode = 1;
} finally {
  await db.close();
}
