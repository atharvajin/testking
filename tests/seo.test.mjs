import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(file,modules={},env={}) {
  const exports={};const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},process:{env},URL});return exports;
}
const routes=load('../lib/public-routes.ts');
test('public paths retain a stable lowercase year-free exam slug',()=>{
  assert.equal(routes.examMockPath('SNAP-2026'),'/snap-mock-test');
  assert.equal(routes.examMockPath('mah-cet'),'/mah-cet-mock-test');
  for(const path of ['/snap-mock-test','/mah-cet-mock-test'])assert.equal(routes.isExamLandingPath(path),true);
  for(const path of ['/exam/take/id','/snap-mock-test?email=private','/SNAP-mock-test'])assert.equal(routes.isExamLandingPath(path),false);
});
test('production allows crawlers to read private noindex pages and lists its sitemap',()=>{
  const api=load('../app/robots.ts',{'@/lib/public-routes':routes},{VERCEL_ENV:'production'});
  const config=api.default();assert.equal(config.rules.allow,'/');assert.equal(config.rules.disallow,undefined);assert.equal(config.sitemap,'https://ilovemocks.in/sitemap.xml');
  const preview=load('../app/robots.ts',{'@/lib/public-routes':routes},{VERCEL_ENV:'preview'}).default();assert.equal(preview.rules.disallow,'/');
});
test('canonicals omit tracking parameters and preview metadata stays noindex',()=>{
  const production=load('../lib/seo.ts',{'@/lib/public-routes':routes},{VERCEL_ENV:'production'});
  const page=production.publicMetadata('/snap-mock-test?utm_source=team#papers');
  assert.equal(page.alternates.canonical,'https://ilovemocks.in/snap-mock-test');assert.equal(page.robots.index,true);assert.equal(production.PRIVATE_METADATA.robots.index,false);
  const preview=load('../lib/seo.ts',{'@/lib/public-routes':routes},{VERCEL_ENV:'preview'});assert.equal(preview.publicMetadata('/').robots.index,false);
});
test('sitemap contains live canonical public pages but no private, query or coming-soon URLs',async()=>{
  const modules={'@/lib/public-routes':routes,'@/lib/practice-exams':{PRACTICE_EXAMS:[{slug:'cmat'},{slug:'mah-mba-cet'},{slug:'ssc-gd'}]},'@/lib/queries':{getExams:async()=>[{slug:'snap',status:'live'},{slug:'xat',status:'coming_soon'}]}};
  const entries=await load('../app/sitemap.ts',modules,{VERCEL_ENV:'production'}).default();const urls=entries.map(entry=>entry.url);
  assert.ok(urls.includes('https://ilovemocks.in/snap-mock-test'));assert.ok(urls.includes('https://ilovemocks.in/snap-exam-pattern'));
  assert.ok(!urls.some(url=>/xat-mock-test|login|dashboard|results|\?|#/.test(url)));
  assert.equal((await load('../app/sitemap.ts',modules,{VERCEL_ENV:'preview'}).default()).length,0);
});
test('private paths receive indexing protection without treating public exam landings as tests',()=>{
  for(const path of ['/login','/tests/snap-mock-1','/exam/take/id','/results/id','/dashboard','/challenge/id','/admin','/account/security'])assert.equal(routes.isPrivatePath(path),true);
  for(const path of ['/','/exams','/guides','/snap-mock-test','/snap-syllabus'])assert.equal(routes.isPrivatePath(path),false);
});

const structured=load('../lib/structured-data.ts',{'@/lib/public-routes':routes});
test('structured data contains accurate site identity and ordered guide breadcrumbs without invented authors',()=>{
  const home=structured.homeStructuredData['@graph'];
  assert.equal(home[0]['@type'],'Organization');assert.equal(home[0].email,'support@ilovemocks.in');assert.equal(home[1]['@type'],'WebSite');
  const graph=structured.guideStructuredData('/snap-syllabus','SNAP syllabus 2026','Preparation checklist')['@graph'];
  const crumbs=graph.find(item=>item['@type']==='BreadcrumbList').itemListElement;
  assert.equal(crumbs.map(item=>item.position).join(','),'1,2,3');assert.equal(crumbs[2].item,'https://ilovemocks.in/snap-syllabus');
  const article=graph.find(item=>item['@type']==='Article');assert.equal(article.author,undefined);assert.equal(article.datePublished,undefined);assert.equal(article.mainEntityOfPage,crumbs[2].item);
});
test('JSON-LD escapes closing script tags while retaining the original data',()=>{
  const data={headline:'</script><script>alert(1)</script>'};const json=structured.serializeStructuredData(data);
  assert.ok(!json.includes('<'));assert.deepEqual(JSON.parse(json),data);
});
test('sharing metadata uses the clean canonical URL and a 1200 by 630 image',()=>{
  const meta=load('../lib/seo.ts',{'@/lib/public-routes':routes}).publicMetadata('/snap-syllabus?utm_source=share','SNAP syllabus','Preparation checklist');
  assert.equal(meta.openGraph.url,'https://ilovemocks.in/snap-syllabus');assert.equal(meta.openGraph.title,'SNAP syllabus');
  assert.equal(meta.openGraph.images[0].width,1200);assert.equal(meta.openGraph.images[0].height,630);assert.equal(meta.twitter.card,'summary_large_image');
});
