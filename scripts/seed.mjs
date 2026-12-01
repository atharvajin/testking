// Seeds mock JSON files into Supabase through the seed_mock() RPC.
// Usage: node scripts/seed.mjs [--dry]
// Env: SEED_EMAIL, SEED_PASSWORD (any signed-up account works; RLS is bypassed inside the RPC).
import { readFileSync, readdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dry = process.argv.includes("--dry");

const EXPECTED = { english: 10, reasoning: 20, quant: 20, ethics: 10 };
const files = readdirSync("seed").filter((f) => /^mock-\d+\.json$/.test(f)).sort();

const seenStems = new Set();
let problems = 0;

function fail(file, msg) {
  problems++;
  console.log(`  ✗ ${file}: ${msg}`);
}

const mocks = [];
for (const file of files) {
  const mock = JSON.parse(readFileSync(`seed/${file}`, "utf8"));
  let total = 0;
  const sectionSlugs = new Set();

  for (const section of mock.sections) {
    sectionSlugs.add(section.slug);
    const expected = EXPECTED[section.slug];
    if (expected === undefined) fail(file, `unknown section ${section.slug}`);
    else if (section.questions.length !== expected)
      fail(file, `${section.slug} has ${section.questions.length} questions, expected ${expected}`);

    let dist = [0, 0, 0, 0];
    for (const q of section.questions) {
      total++;
      if (!q.stem?.trim()) fail(file, "empty stem");
      if (!Array.isArray(q.options) || q.options.length !== 4) fail(file, `bad options: ${q.stem?.slice(0, 40)}`);
      if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3)) fail(file, `bad answer: ${q.stem?.slice(0, 40)}`);
      if (!q.explanation?.trim()) fail(file, `no explanation: ${q.stem?.slice(0, 40)}`);
      if (new Set(q.options).size !== 4) fail(file, `duplicate options: ${q.stem?.slice(0, 40)}`);
      if (q.stem.includes("$j$")) fail(file, "stem contains SQL dollar quote");
      const key = (q.stem + "|" + q.options.join("|")).toLowerCase();
      if (seenStems.has(key)) fail(file, `duplicate stem across mocks: ${q.stem.slice(0, 50)}`);
      seenStems.add(key);
      dist[q.answer]++;
    }
  }

  if (sectionSlugs.size !== 4) fail(file, `has ${sectionSlugs.size} sections`);
  if (total !== 60) fail(file, `total ${total} questions`);

  // Shuffle options so the key is not clustered on A/B/C/D. Seeded by stem, so reruns are stable.
  for (const section of mock.sections) {
    const dist = [0, 0, 0, 0];
    for (const q of section.questions) {
      let h = 2166136261;
      for (const ch of q.stem) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
      let s = h >>> 0;
      const rand = () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const idx = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [idx[i], idx[j]] = [idx[j], idx[i]];
      }
      q.options = idx.map((i) => q.options[i]);
      q.answer = idx.indexOf(q.answer);
      dist[q.answer]++;
    }
    if (Math.max(...dist) > Math.max(4, section.questions.length * 0.6))
      fail(file, `${section.slug} answer key skewed after shuffle ${dist}`);
  }

  mocks.push(mock);
  console.log(`${file}: ${mock.slug} — ${total} questions across ${mock.sections.length} sections`);
}

if (problems) {
  console.log(`\n${problems} problem(s) found. Fix before seeding.`);
  process.exit(1);
}

if (dry) {
  console.log("\nDry run OK.");
  process.exit(0);
}

const sb = createClient(url, anon, { auth: { persistSession: false } });
const { error: authError } = await sb.auth.signInWithPassword({
  email: process.env.SEED_EMAIL,
  password: process.env.SEED_PASSWORD,
});
if (authError) {
  console.log("sign-in failed:", authError.message);
  process.exit(1);
}

for (const mock of mocks) {
  const { data, error } = await sb.rpc("seed_mock", { payload: mock });
  console.log(mock.slug, "->", error ? "ERROR " + error.message : JSON.stringify(data));
}
