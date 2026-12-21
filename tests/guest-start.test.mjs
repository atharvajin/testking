import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function load(path, modules = {}, env = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require: (name) => {
      if (!(name in modules)) throw new Error(name);
      return modules[name];
    },
    crypto: globalThis.crypto,
    process: { env },
  });
  return exports;
}

const exam = load("../lib/exam.ts");
const access = load("../lib/guest-access.ts");
const profiles = load("../lib/practice-exams.ts");
const testId = "93000000-0000-4000-8000-000000000001";
function fixture({ rollout = true, slug = access.GUEST_MOCK_SLUG, examSlug = slug.startsWith("xat-") ? "xat" : "snap", user = null, session = true, error = null } = {}) {
  const calls = [];
  const authenticate = (method) => async (input) => {
    calls.push([method, input]);
    return { error, data: { user: { id: "guest" }, session: session ? {} : null } };
  };
  const sb = {
    auth: {
      getUser: async () => ({ data: { user } }),
      signInAnonymously: authenticate("anonymous"),
      signUp: authenticate("email"),
    },
    from: (table) => table === "tests"
      ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { slug, exams: { slug: examSlug } } }) }) }) }
      : { update: () => ({ eq: async () => ({ error: null }) }) },
    rpc: async (name) => {
      calls.push([name]);
      if (name === "guest_trial_attempt") return { data: null };
      return { data: "fixture-attempt" };
    },
  };
  const { startAttempt } = load("../lib/actions.ts", {
    "next/navigation": { redirect: (dest) => { throw new Error("Redirect " + dest); } },
    "next/cache": {}, "@/lib/supabase/server": { createClient: async () => sb },
    "@/lib/exam": exam, "@/lib/guest-access": access, "@/lib/site-analytics": {},
    "@/lib/practice-exams": profiles,
  }, { GUEST_ANONYMOUS_AUTH: rollout ? "true" : "false", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "fixture-site-key" });
  return { startAttempt, calls };
}

test("email-free Mock 1 gets a session with CAPTCHA and does not request a signup email", async () => {
  const s = fixture();
  await assert.rejects(s.startAttempt(testId, null, "fixture-token"), /Redirect \/exam\/take\/fixture-attempt/);
  assert.deepEqual(s.calls.map(([name]) => name), ["anonymous", "start_exam_attempt", "log_event"]);
  assert.deepEqual(Object.keys(s.calls[0][1]), ["options"]);
  assert.equal(s.calls[0][1].options.captchaToken, "fixture-token");
});

test("registered students can start all new exam profiles while guests must create an account", async () => {
  for (const profile of profiles.PRACTICE_EXAMS) {
    const details={slug:profile.slug+'-full-length-1',examSlug:profile.slug};
    const member=fixture({...details,user:{id:'registered-student',is_anonymous:false,email:'student@example.invalid'}});
    await assert.rejects(member.startAttempt(testId),/Redirect \/exam\/take\/fixture-attempt/);
    assert.ok(member.calls.some(([name])=>name==='start_exam_attempt'));
    const guest=fixture(details);await assert.rejects(guest.startAttempt(testId),/Redirect \/guest-signup/);assert.equal(guest.calls.length,0);
  }
});

test("starts no attempt and creates no fallback identity when guest Auth fails or has no session", async () => {
  for (const options of [{ session: false }, { error: { message: "Anonymous Auth disabled" } }]) {
    const s = fixture(options);
    assert.match((await s.startAttempt(testId, null, "fixture-token")).error, /Could not start/);
    assert.deepEqual(s.calls.map(([name]) => name), ["anonymous"]);
  }
  const old = fixture({ rollout: false, session: false });
  assert.match((await old.startAttempt(testId, null, "fixture-token")).error, /Could not start/);
  assert.deepEqual(old.calls.map(([name]) => name), ["email"]);
});

test("the rollout switch leaves legacy deployments working until anonymous Auth is ready", async () => {
  const s = fixture({ rollout: false });
  await assert.rejects(s.startAttempt(testId, null, "fixture-token"), /Redirect \/exam\/take\/fixture-attempt/);
  assert.equal(s.calls[0][0], "email");
  assert.match(s.calls[0][1].email, /@guest\.testking\.dev$/);
});

test("non-trial mocks and missing CAPTCHA create no guest identity", async () => {
  const s = fixture({ slug: "xat-mock-1" });
  await assert.rejects(s.startAttempt(testId, null, "fixture-token"), /Redirect \/guest-signup/);
  assert.equal(s.calls.length, 0);
  const retired = fixture({ slug: "snap-mock-2" });
  await assert.rejects(retired.startAttempt(testId, null, "fixture-token"), /no longer available/);
  assert.equal(retired.calls.length, 0);
  const missingCaptcha = fixture();
  assert.match((await missingCaptcha.startAttempt(testId)).error, /Complete verification/);
  assert.equal(missingCaptcha.calls.length, 0);
});

test("a returning anonymous guest keeps the existing session", async () => {
  const s = fixture({ user: { id: "guest", is_anonymous: true } });
  await assert.rejects(s.startAttempt(testId), /Redirect \/exam\/take\/fixture-attempt/);
  assert.deepEqual(s.calls.map(([name]) => name), ["guest_trial_attempt", "start_exam_attempt", "log_event"]);
});
