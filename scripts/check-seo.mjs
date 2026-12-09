// Read-only deployment smoke check. Run after every deployment.
// node scripts/check-seo.mjs https://dev.ilovemocks.in --preview
import assert from 'node:assert/strict';
const base=process.argv[2];if(!base)throw Error('Supply the deployment origin.');
const origin=new URL(base).origin,preview=process.argv.includes('--preview');
const canonicalOrigin='https://ilovemocks.in';
async function get(path,redirect='follow') { const response=await fetch(origin+path,{redirect,signal:AbortSignal.timeout(30000)});return {response,html:await response.text()}; }
for(const path of ['/','/exams','/guides','/snap-mock-test','/snap-exam-pattern','/snap-syllabus','/calendar','/privacy','/terms']) {
  const {response,html}=await get(path+'?utm_source=seo-check');assert.equal(response.status,200,path);
  const canonical=html.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/);assert.equal(canonical && new URL(canonical[1]).href,new URL(canonicalOrigin+path).href,`${path}: canonical`);
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,`${path}: exactly one server-rendered H1`);
  assert.match(html,/<p(?:\s|>)[\s\S]*?<\/p>/,`${path}: server-rendered paragraphs`);
  const robots=html.match(/<meta\b[^>]*name="robots"[^>]*content="([^"]+)"/)?.[1]||'';
  assert.ok(preview?robots.includes('noindex'):!robots.includes('noindex'),`${path}: indexability`);
  console.log(`PASS public HTML, H1, canonical and robots: ${path}`);
}
const robot=await get('/robots.txt');assert.equal(robot.response.status,200);
if(preview)assert.match(robot.html,/Disallow: \//);else {assert.doesNotMatch(robot.html,/Disallow: \/\s*$/m);assert.match(robot.html,/Sitemap: https:\/\/ilovemocks\.in\/sitemap.xml/);}
const sitemap=await get('/sitemap.xml');assert.equal(sitemap.response.status,200);if(!preview)assert.match(sitemap.html,/https:\/\/ilovemocks\.in\/snap-mock-test/);assert.doesNotMatch(sitemap.html,/<loc>[^<]*(?:login|results|dashboard|testking-one|dev\.ilovemocks)/);
for(const path of ['/login','/register','/tests/snap-mock-1']){const {html,response}=await get(path);assert.equal(response.status,200,path);assert.match(html,/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/,path);console.log(`PASS private noindex: ${path}`);}
const redirect=await get('/exams/snap?type=full','manual');assert.equal(redirect.response.status,301);assert.equal(new URL(redirect.response.headers.get('location'),origin).pathname,'/snap-mock-test');assert.equal(new URL(redirect.response.headers.get('location'),origin).search,'?type=full');
for(const path of ['/dashboard','/results/seo-check','/exam/take/seo-check','/challenge/seo-check']) { const {response}=await get(path,'manual');assert.match(response.headers.get('x-robots-tag')||'',/noindex/,`${path}: private response protection`); }
console.log('PASS robots, sitemap and legacy redirect.');
