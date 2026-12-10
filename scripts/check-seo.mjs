// Read-only deployment smoke check. Run after every deployment.
// node scripts/check-seo.mjs https://dev.ilovemocks.in --preview
import assert from 'node:assert/strict';
const base=process.argv[2];if(!base)throw Error('Supply the deployment origin.');
const origin=new URL(base).origin,preview=process.argv.includes('--preview');
const canonicalOrigin='https://ilovemocks.in';
async function get(path,redirect='follow') { const response=await fetch(origin+path,{redirect,signal:AbortSignal.timeout(30000)});return {response,html:await response.text()}; }
for(const path of ['/','/exams','/guides','/snap-mock-test','/snap-exam-pattern','/snap-syllabus','/xat-exam-pattern','/xat-syllabus','/calendar','/about','/contact','/privacy','/terms']) {
  const {response,html}=await get(path+'?utm_source=seo-check');assert.equal(response.status,200,path);
  const canonical=html.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/);assert.equal(canonical && new URL(canonical[1]).href,new URL(canonicalOrigin+path).href,`${path}: canonical`);
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,`${path}: exactly one server-rendered H1`);
  assert.match(html,/<p(?:\s|>)[\s\S]*?<\/p>/,`${path}: server-rendered paragraphs`);
  const robots=html.match(/<meta\b[^>]*name="robots"[^>]*content="([^"]+)"/)?.[1]||'';
  assert.ok(preview?robots.includes('noindex'):!robots.includes('noindex'),`${path}: indexability`);
  assert.match(html,/<meta[^>]*property="og:image"[^>]*content="https:\/\/ilovemocks\.in\/social-preview"/,`${path}: social image`);
  assert.match(html,/<meta[^>]*property="og:url"[^>]*content="https:\/\/ilovemocks\.in/,`${path}: social URL`);
  if (['/','/snap-exam-pattern','/snap-syllabus','/xat-exam-pattern','/xat-syllabus'].includes(path)) {
    const scripts=[...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(match=>JSON.parse(match[1]));
    const types=scripts.flatMap(data=>data['@graph']||[data]).map(item=>item['@type']);
    for(const type of path==='/'?['Organization','WebSite']:['BreadcrumbList','Article'])assert.ok(types.includes(type),`${path}: ${type}`);
  }
  console.log(`PASS public HTML, H1, canonical, sharing and structured data: ${path}`);
}
const robot=await get('/robots.txt');assert.equal(robot.response.status,200);
if(preview)assert.match(robot.html,/Disallow: \//);else {assert.doesNotMatch(robot.html,/Disallow: \/\s*$/m);assert.match(robot.html,/Sitemap: https:\/\/ilovemocks\.in\/sitemap.xml/);}
const sitemap=await get('/sitemap.xml');assert.equal(sitemap.response.status,200);if(!preview)assert.match(sitemap.html,/https:\/\/ilovemocks\.in\/snap-mock-test/);assert.doesNotMatch(sitemap.html,/<loc>[^<]*(?:login|results|dashboard|testking-one|dev\.ilovemocks)/);
for(const path of ['/login','/register','/tests/snap-mock-1']){const {html,response}=await get(path);assert.equal(response.status,200,path);assert.match(html,/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/,path);console.log(`PASS private noindex: ${path}`);}
const redirect=await get('/exams/snap?type=full','manual');assert.equal(redirect.response.status,301);assert.equal(new URL(redirect.response.headers.get('location'),origin).pathname,'/snap-mock-test');assert.equal(new URL(redirect.response.headers.get('location'),origin).search,'?type=full');
for(const path of ['/dashboard','/results/seo-check','/exam/take/seo-check','/challenge/seo-check']) { const {response}=await get(path,'manual');assert.match(response.headers.get('x-robots-tag')||'',/noindex/,`${path}: private response protection`); }
console.log('PASS robots, sitemap and legacy redirect.');

for (const path of ['/this-page-does-not-exist','/no-such-mock-test','/missing/nested-page']) { const missing=await get(path);assert.equal(missing.response.status,404,path);assert.match(missing.html,/Let’s get you back to practice/); }
const image=await fetch(origin+'/social-preview');assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/png/);
const bytes=Buffer.from(await image.arrayBuffer());assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);
console.log('PASS helpful 404 and 1200 x 630 sharing image.');
