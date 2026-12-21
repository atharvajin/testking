import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function load(file, modules, globals = {}) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  const exports = {};
  runInNewContext(outputText, { exports, require: name => {
    if (!(name in modules)) throw new Error("Unexpected import: " + name);
    return modules[name];
  }, process: { env: { NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-test-key" } }, AbortSignal, console, ...globals });
  return exports;
}

test("authenticated clients and user lookups are reused only within a render request", async () => {
  let request = new Map();
  let user = "student-a";
  let lookups = 0;
  let blocked = false;
  let missing = false;
  let invalid = false;
  let profiles = 0;
  const cache = fn => (...args) => {
    if (!request.has(fn)) request.set(fn, fn(...args));
    return request.get(fn);
  };
  const api = load("../lib/supabase/server.ts", {
    "@/lib/server-diagnostics": { diagnosticFetch: (...args)=>fetch(...args) },
    react: { cache },
    "next/headers": { headers: async()=>({get:()=>null}), cookies: async () => {
      const id = user;
      return { getAll: () => [{ name: "session", value: id }], set: () => {} };
    } },
    "@supabase/ssr": { createServerClient: (_url, _key, options) => {
      const builder = { select: () => builder, eq: () => builder, maybeSingle: async () => { profiles++; return { data: missing ? null : { is_banned: blocked }, error: null }; } };
      return { from: () => builder, auth: { getClaims: async () => {
        lookups++;
        return { data: invalid ? null : { claims: { sub: options.cookies.getAll()[0].value } }, error: invalid ? { message: "Invalid JWT" } : null };
      } } };
    } },
  });
  const [first, repeated] = await Promise.all([api.getUser(), api.getUser()]);
  const profile=await api.getProfile(first.data.user.id);
  assert.equal(profile.data.is_banned,false);
  assert.equal(first.data.user.id, "student-a");
  assert.equal(first, repeated);
  assert.equal(lookups, 1);
  assert.equal(profiles, 1, "header and page share the live account check");
  request = new Map();
  user = "student-b";
  assert.equal((await api.getUser()).data.user.id, "student-b");
  assert.equal(lookups, 2);
  request = new Map();
  blocked = true;
  assert.equal((await api.getUser()).data.user, null);
  request = new Map(); blocked = false; missing = true;
  assert.equal((await api.getUser()).data.user, null, "revoked sessions cannot read their profile through RLS");
  request = new Map(); invalid = true;
  const previous = profiles;
  assert.equal((await api.getUser()).data.user, null);
  assert.equal(profiles, previous, "invalid JWTs stop before private queries");
});

test("the shared catalog cache uses anonymous credentials and excludes private tests and sections", async () => {
  const queries = [];
  let options;
  let cacheOptions;
  const api = load("../lib/catalog.ts", {
    "@/lib/guest-access": { GUEST_MOCK_SLUG: "snap-mock-1" },
    "@/lib/practice-exams": { PRACTICE_EXAMS: [{slug:"cmat"}] },
    react: { cache: fn => fn },
    "next/cache": { unstable_cache: (fn, _keys, config) => { cacheOptions = config; return fn; } },
    "@supabase/supabase-js": { createClient: (_url, key, config) => {
      assert.equal(key, "public-test-key");
      options = config;
      return { from: table => {
        const query = { table, filters: [] };
        queries.push(query);
        const builder = {
          select: fields => { query.fields = fields; return builder; },
          is: (...args) => { query.filters.push(["is", ...args]); return builder; },
          neq: (...args) => { query.filters.push(["neq", ...args]); return builder; },
          eq: (...args) => { query.filters.push(["eq", ...args]); return builder; },
          order: () => builder,
          then: resolve => resolve({ data: table === "exams" ? [{id:"snap",slug:"snap"},{id:"xat",slug:"xat"}] : table === "tests" ? [{id:"mock1",slug:"snap-mock-1",exam_id:"snap"},{id:"mock2",slug:"snap-mock-2",exam_id:"snap"},{id:"xat1",slug:"new-xat-paper",exam_id:"xat"}] : [{test_id:"mock1"},{test_id:"mock2"},{test_id:"xat1"}], error: null }),
        };
        return builder;
      } };
    } },
  });
  const catalog = await api.getCatalog();
  assert.equal(catalog.tests.map(test=>test.slug).join(","),"snap-mock-1,new-xat-paper");
  assert.equal(catalog.sections.map(section=>section.test_id).join(","),"mock1,xat1");
  assert.equal(options.auth.persistSession, false);
  assert.equal(options.auth.autoRefreshToken, false);
  assert.equal(options.cookies, undefined);
  assert.equal(cacheOptions.revalidate, 60);
  assert.equal(queries.length, 3);
  assert.deepEqual(queries.find(q => q.table === "tests").filters, [["is", "owner_id", null], ["is","archived_at",null], ["neq", "kind", "personalized"]]);
  assert.deepEqual(queries.find(q => q.table === "sections").filters, [["is", "tests.owner_id", null], ["is","tests.archived_at",null], ["neq", "tests.kind", "personalized"]]);
});

test("analytics sends one entry and one exit even if hide, pagehide, and cleanup all run", async () => {
  const effects=[];
  let now = 1000;
  const events = new Map();
  const requests = [];
  const beacons = [];
  const document = { referrer: "", visibilityState: "visible", addEventListener: (name, fn) => events.set(name, fn), removeEventListener: name => events.delete(name) };
  const window = { addEventListener: (name, fn) => events.set(name, fn), removeEventListener: name => events.delete(name) };
  const api = load("../components/AnalyticsTracker.tsx", {
    react: { useState: () => [true,()=>{}], useEffect: fn => { effects.push(fn); } },
    "next/navigation": { usePathname: () => "/exams" },
    "@/lib/session": { getSessionId: () => "test-session", getScreenSize: () => ({ width: 390, height: 667 }) },
    "@/lib/site-analytics": {ANALYTICS_CONSENT_KEY:"consent",ANALYTICS_CONSENT_EVENT:"consent-change",analyticsPage:()=>true,browserPrivacyOptOut:()=>false},
  }, { window, document, navigator: { userAgent: "test", sendBeacon: (_url, body) => { beacons.push(body); return true; } },
    Date: { now: () => now }, Blob,localStorage:{getItem:()=>"accepted"},
    fetch: (_url, init) => { requests.push(JSON.parse(init.body)); return Promise.resolve({ ok: true }); },
  });
  api.default({authenticated:true});
  const cleanups=effects.map(effect=>effect());
  assert.equal(requests.length, 1);
  now = 2500;
  document.visibilityState = "hidden";
  events.get("visibilitychange")();
  events.get("pagehide")();
  cleanups.forEach(cleanup=>cleanup?.());
  assert.equal(beacons.length, 1);
  assert.equal(JSON.parse(await beacons[0].text()).timeOnPageMs, 1500);
  assert.equal(events.size, 0);
});

test("blocked browser storage does not crash session identification", () => {
  const api = load("../lib/session.ts", {}, {
    window: {}, localStorage: { getItem: () => { throw new Error("storage blocked"); } },
    crypto: { randomUUID: () => "temporary-session" },
  });
  assert.equal(api.getSessionId(), "temporary-session");
});

test("a removed public mock cannot return through the personalized lookup fallback", async () => {
  const filters=[];
  const builder={select:()=>builder,eq:(...args)=>{filters.push(args);return builder;},is:()=>builder,maybeSingle:async()=>({data:null,error:null})};
  const api=load("../lib/queries.ts", {
    "@/lib/catalog":{getCatalog:async()=>({tests:[{slug:"snap-mock-1"}]})},
    "@/lib/supabase/server":{createClient:async()=>({from:()=>builder})},
  });
  assert.equal((await api.getTestBySlug("snap-mock-1")).slug,"snap-mock-1");
  assert.equal(await api.getTestBySlug("snap-mock-2"),null);
  assert.ok(filters.some(([field,value])=>field==="kind"&&value==="personalized"));
});
test("a previously published mock cannot start a new attempt after catalogue removal", async () => {
  let started=false;
  const builder={select:()=>builder,eq:()=>builder,maybeSingle:async()=>({data:{slug:"snap-mock-2",kind:"full",difficulty:"medium"},error:null})};
  const api=load("../lib/actions.ts", {
    "@/lib/practice-exams":{practiceExam:()=>undefined},
    "next/navigation":{},"next/cache":{},"@/lib/exam":{UUID:/^[a-f0-9-]{36}$/},
    "@/lib/guest-access":{GUEST_MOCK_SLUG:"snap-mock-1",isGuest:()=>false},"@/lib/site-analytics":{},
    "@/lib/supabase/server":{createClient:async()=>({from:()=>builder,auth:{getUser:async()=>({data:{user:{id:"student"}}})},rpc:async()=>{started=true;}})},
  });
  await assert.rejects(api.startAttempt("11111111-1111-4111-8111-111111111111"),/no longer available/);
  assert.equal(started,false);
});
