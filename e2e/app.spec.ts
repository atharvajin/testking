import { test, expect, type Page } from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsvBank} from '../lib/question-bank-parse';
import {normalizePracticeSections} from '../lib/practice-exams';
const originalBanks=JSON.parse(readFileSync('data/xat-practice/manifest.json','utf8')).banks.map((bank:any)=>({...bank,key:bank.id,file_name:bank.file.split('/').at(-1)}));
const upcomingBanks=JSON.parse(readFileSync('data/upcoming-exams/manifest.json','utf8')).banks.map((bank:any,i:number)=>({...bank,index:i,id:`99000000-0000-4000-8000-${String(50000+i).padStart(12,'0')}`,key:bank.id,file_name:bank.file.split('/').at(-1)}));
const parsedUpcomingBanks=upcomingBanks.map((bank:any)=>({...bank,parsed_sections:normalizePracticeSections(parseCsvBank(readFileSync('data/upcoming-exams/'+bank.file,'utf8')).sections,bank.exam_slug)}));

const fixture='http://127.0.0.1:54329';
test.beforeEach(async({page,request})=>{
  page.on('pageerror',error=>console.log('Fixture browser error:',error.message.slice(0,300)));
  page.on('console',message=>{if(message.type()==='error')console.log('Fixture console:',message.text().slice(0,300));});
  await request.post(fixture+'/__fixture/reset');
  await page.addInitScript(()=>{
    try{localStorage.setItem('ilovemocks:analytics-consent:v3','declined');}catch{/* Opaque documents have no site storage. */}
    // Docker --network none reports OS-offline even while loopback works.
    // Model connectivity events here; context.setOffline still blocks real requests.
    let online=true;
    window.addEventListener('online',()=>{online=true;});window.addEventListener('offline',()=>{online=false;});
    Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>online});
  });
  // No real challenge, email, analytics or other external service in this suite.
  await page.route('https://**/*',async route=>{
    if(new URL(route.request().url()).origin==='https://localhost:3100')return route.continue();
    if(route.request().url().startsWith('https://challenges.cloudflare.com/turnstile/'))return route.fulfill({contentType:'application/javascript',body:'window.turnstile={render:(el,o)=>{el.textContent="Test verification complete";setTimeout(()=>o.callback("fixture-captcha"),20);return "test-widget"},remove:()=>{}}'});
    return route.abort();
  });
});
async function login(page:Page,admin=false){
  await page.goto('/login');
  await page.getByLabel('Email address',{exact:true}).fill(admin?'admin@example.invalid':'student@example.invalid');
  await page.getByLabel('Password',{exact:true}).fill('fixture-password-123');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(admin?/\/admin$/:/\/dashboard$/);
  if(admin)await expect(page.getByRole('heading',{name:'Admin dashboard',exact:true})).toBeVisible();
}
async function begin(page:Page,slug='snap-mock-1'){
  await page.goto('/tests/'+slug);
  await page.getByLabel('I have read the instructions.').check();
  await page.getByRole('button',{name:'I’m ready to begin'}).click();
  await expect(page).toHaveURL(/\/exam\/take\//);
  await expect(page.getByRole('region',{name:'Current question'})).toBeVisible();
}

test('broad SSC GD windows appear once and never fill day cells, agendas or exports',async({page})=>{
 await page.clock.setFixedTime(new Date('2027-01-06T06:00:00Z'));
 await page.goto('/calendar?exams=ssc-gd-2027');
 const windowPanel=page.getByRole('region',{name:'Tentative exam windows'});
 await expect(windowPanel.getByRole('article',{name:'SSC GD 2027 scheduling window'})).toHaveCount(1);
 await expect(windowPanel).toContainText('Jan 2027');await expect(windowPanel).toContainText('Mar 2027');
 await expect(page.getByRole('button',{name:/Export .ics/})).toBeDisabled();
 const monthHeading=page.locator('#calendar-month-title');
 const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const [monthName,year]=String(await monthHeading.innerText()).trim().split(/\s+/);
 const offset=(2027-Number(year))*12-monthNames.indexOf(monthName);
 expect(Math.abs(offset)).toBeLessThan(36);
 for(let i=0;i<Math.abs(offset);i++){
  const previous=await monthHeading.innerText();
  await page.getByRole('button',{name:offset>0?'Next month':'Previous month',exact:true}).click();
  await expect(monthHeading).not.toHaveText(previous);
 }
 await expect(monthHeading).toHaveText('January 2027');
 await expect(page.locator('.cal-day .cal-day-event').filter({hasText:'SSC GD'})).toHaveCount(0);
 await page.getByRole('button',{name:'Wednesday, 6 January 2027, 0 events',exact:true}).click();
 await expect(page.getByRole('dialog')).toContainText('No verified event');
 await page.getByRole('button',{name:'Close day details'}).click();
 for(const month of ['February 2027','March 2027']){
  await page.getByRole('button',{name:'Next month',exact:true}).click();await expect(monthHeading).toHaveText(month);
  await expect(page.locator('.cal-day .cal-day-event').filter({hasText:'SSC GD'})).toHaveCount(0);
  await expect(windowPanel.getByRole('article')).toHaveCount(1);
 }
 await page.getByRole('button',{name:'Agenda',exact:true}).click();
 await expect(page.locator('.cal-agenda .cal-agenda-row')).toHaveCount(0);
 await expect(windowPanel.getByRole('article')).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
});

test('new exam guides contain server-rendered content and hydrate with their CSP nonces intact',async({page})=>{
 const errors:{path:string;message:string}[]=[];
 page.on('pageerror',error=>errors.push({path:new URL(page.url()).pathname,message:error.message}));
 for(const slug of ['cmat','mah-mba-cet','ssc-gd'])for(const kind of ['exam-pattern','syllabus']){
  const response=await page.goto('/'+slug+'-'+kind);expect(response?.status()).toBe(200);
  expect(await response!.text()).toContain(kind==='exam-pattern'?'Paper structure':'preparation checklist');
  await expect(page.locator('h1')).toHaveCount(1);
  expect(await page.locator('script[type="application/ld+json"]').evaluate((el:HTMLScriptElement)=>(el.nonce??'').length)).toBeGreaterThan(10);
  await page.getByRole('button',{name:'Search website',exact:true}).first().click();
  await expect(page.getByRole('dialog',{name:'Search iLoveMocks'})).toBeVisible();await page.keyboard.press('Escape');
 }
 expect(errors).toEqual([]);
});

test('all 31 upcoming banks complete private download, creation, answer recovery and scoring workflows',async({page,request})=>{
 test.setTimeout(900000);
 const hydrationErrors:{path:string;message:string}[]=[];
 page.on('pageerror',error=>hydrationErrors.push({path:new URL(page.url()).pathname,message:error.message}));
 const first=upcomingBanks[0];
 expect((await page.request.get('/api/admin/practice-library/'+first.key)).status()).toBe(401);
 await request.post(fixture+'/__fixture/upcoming-banks');await login(page,true);
 await page.goto('/admin/practice-library');
 await expect(page.getByRole('heading',{name:'Exam starter library',exact:true})).toBeVisible();
 await expect(page.getByText(/740 separate questions/)).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
 const csv=await page.request.get('/api/admin/practice-library/'+first.key);
 expect(csv.status()).toBe(200);expect(csv.headers()['cache-control']).toContain('no-store');expect(await csv.text()).toContain('option_a');
 for(const bank of upcomingBanks){
  const download=await page.request.get('/api/admin/practice-library/'+bank.key);
  expect(download.status()).toBe(200);
  expect(createHash('sha256').update(await download.body()).digest('hex')).toBe(bank.sha256);
 }
 expect((await page.request.get('/api/admin/practice-library/not-a-bank')).status()).toBe(404);
 const representatives=upcomingBanks.filter((b:any)=>b.key.endsWith('full-length-1')||b.key.endsWith('daily-1')||b.key.endsWith('sectional-lr-1')||b.key.endsWith('sectional-gir-1'));
 for(const bank of upcomingBanks){
  if(representatives.includes(bank)){
   await page.goto('/admin/question-banks?page='+String(Math.floor((upcomingBanks.length-1-bank.index)/20)+1));
   const row=page.getByRole('row').filter({hasText:bank.file_name});
   await row.getByRole('button',{name:'Create mock',exact:true}).click();
   await expect(row.locator('[name=exam_slug]')).toHaveValue(bank.exam_slug);
   await expect(row.locator('[name=correct_mark]')).toHaveValue(String(bank.correct_mark));
   await expect(row.locator('[name=wrong_mark]')).toHaveValue(String(bank.wrong_mark));
   await expect(row.locator('[name=difficulty]')).toHaveValue(bank.difficulty);
   await row.locator('[name=test_name]').fill(bank.key);await row.locator('[name=test_slug]').fill(bank.key);
   await row.locator('[name=duration_minutes]').fill(String(bank.duration_minutes));
   await row.getByRole('button',{name:'Generate mock from these questions',exact:true}).click();await expect(row).toContainText('Mock created');
  }else{
   const details={id:bank.id,exam_slug:bank.exam_slug,exam_name:bank.exam_name,exam_year:String(bank.exam_year),test_slug:bank.key,test_name:bank.key,duration_minutes:String(bank.duration_minutes),correct_mark:String(bank.correct_mark),wrong_mark:String(bank.wrong_mark),mock_type:bank.mock_type,difficulty:bank.difficulty,difficulty_filter:'all',question_count:String(bank.question_count)};
   const response=await page.request.post('/api/admin/question-banks/publish',{data:details,headers:{origin:'https://localhost:3100'}});expect(await response.json()).toMatchObject({ok:true});
  }
 }
 await page.goto('/');
 const collections=page.getByRole('region',{name:'Practice by exam',exact:true});
 for(const [name,papers,questions] of [['CMAT',11,250],['MAH MBA CET',10,280],['SSC GD',10,210]] as const){
  const card=collections.getByRole('article').filter({has:page.getByRole('link',{name,exact:true})});
  await expect(card).toContainText(`${papers} papers · ${questions} questions`);
  await expect(card).not.toContainText('previous-year');
 }
 for(const name of ['CMAT','MAH MBA CET','SSC GD']){
  if(await page.getByRole('button',{name:'Open menu'}).isVisible())await page.getByRole('button',{name:'Open menu'}).click();
  await page.getByRole('button',{name:'Search website',exact:true}).first().click();
  await page.getByRole('dialog',{name:'Search iLoveMocks'}).getByRole('combobox').fill(name);
  await expect(page.getByRole('option').filter({hasText:name+' mock tests'})).toBeVisible();
  await page.keyboard.press('Escape');
 }
 await page.goto('/calendar?exams=cmat-2027,mah-mba-cet-2027,ssc-gd-2027');
 const practiceLinks=page.getByRole('navigation',{name:'Related exam pages'});
 await expect(practiceLinks.getByRole('link')).toHaveCount(3);
 await expect(practiceLinks.getByRole('link',{name:'Explore SSC GD practice →'})).toHaveAttribute('href','/ssc-gd-mock-test');
 await page.goto('/guides');
 for(const name of ['CMAT','MAH MBA CET','SSC GD'])await expect(page.getByRole('link',{name:`Browse ${name} practice papers`,exact:true})).toBeVisible();
 await page.goto('/planner');
 for(const name of ['CMAT','MAH MBA CET','SSC GD'])await expect(page.getByRole('checkbox',{name,exact:true})).toBeVisible();
 for(const [slug,count]of [['cmat',11],['mah-mba-cet',10],['ssc-gd',10]] as const){
  await page.goto('/'+slug+'-mock-test');await expect(page.getByText(count+' matching papers',{exact:true})).toBeVisible();
  for(const level of ['easy','medium','hard']){
   await page.getByRole('combobox',{name:/^Difficulty/}).selectOption(level);
   const matching=upcomingBanks.filter((bank:any)=>bank.exam_slug===slug&&bank.difficulty===level).length;
   await expect(page.getByText(matching+' matching paper'+(matching===1?'':'s'),{exact:true})).toBeVisible();
  }
  await page.goto('/'+slug+'-exam-pattern');await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'Paper structure'})).toBeVisible();
  expect(await page.locator('script[type="application/ld+json"]').evaluate((el:HTMLScriptElement)=>(el.nonce??'').length)).toBeGreaterThan(10);
 }
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await expect(page).toHaveURL('/');
 await expect(page.getByRole('link',{name:'Sign in',exact:true})).toBeVisible();
 await login(page);
 expect((await page.request.get('/api/admin/practice-library/'+first.key)).status()).toBe(403);
 for(const bank of upcomingBanks){
  const parsed=parsedUpcomingBanks.find((candidate:any)=>candidate.key===bank.key)!;
  const firstSection=parsed.parsed_sections[0].section_slug;
  const firstQuestions=parsed.parsed_sections.filter((question:any)=>question.section_slug===firstSection);
  const correctFirst=firstQuestions[0].correct_index,wrongSecond=(firstQuestions[1].correct_index+1)%bank.options;
  await begin(page,bank.key);const current=page.getByRole('region',{name:'Current question'});
  await expect(current.locator('.opt')).toHaveCount(bank.options);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  await current.locator('.opt').nth(correctFirst).click();await page.getByRole('button',{name:'Save & next',exact:true}).click();
  await page.getByRole('button',{name:'Previous',exact:true}).click();await page.getByRole('button',{name:'Clear response',exact:true}).click();
  await expect(current.locator('.is-on')).toHaveCount(0);
  await current.locator('.opt').nth(correctFirst).click();await page.getByRole('button',{name:'Mark for review & next',exact:true}).click();
  await expect(page.locator('[aria-label^="Question 1,"]')).toHaveClass(/st-am/);
  await current.locator('.opt').nth(wrongSecond).click();await page.getByRole('button',{name:'Save & next',exact:true}).click();
  await current.locator('.opt').nth(0).click();await page.getByRole('button',{name:'Save & next',exact:true}).click();
  await page.getByRole('button',{name:'Previous',exact:true}).click();await page.getByRole('button',{name:'Clear response',exact:true}).click();
  await expect(current.locator('.is-on')).toHaveCount(0);
  await page.reload();await expect(current).toBeVisible();
  await page.getByRole('button',{name:'End test',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Submit test',exact:true}).click();
  await expect(page).toHaveURL(/\/results\//);await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
  const state=await (await request.get(fixture+'/__fixture/state')).json();const attempt=state.attempts[0];
  expect(attempt.total_questions).toBe(bank.question_count);expect(attempt.correct_mark).toBe(bank.correct_mark);expect(attempt.wrong_mark).toBe(bank.wrong_mark);
  expect(attempt.correct_count).toBe(1);expect(attempt.wrong_count).toBe(1);expect(attempt.unattempted_count).toBe(bank.question_count-2);
  expect(attempt.score).toBe(bank.correct_mark+bank.wrong_mark);
  await page.reload();await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
 }
 expect(hydrationErrors).toEqual([]);
});

test('private bank upload finishes while the list refresh is delayed',async({page,request})=>{
 await login(page,true);await page.goto('/admin/question-banks');
 const form=page.locator('form.qb-drop');
 await form.getByRole('combobox',{name:'Mock type',exact:true}).selectOption('daily_practice');
 await form.getByRole('combobox',{name:'Paper difficulty',exact:true}).selectOption('easy');
 await form.locator('[name=file]').setInputFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('question,answer\nNo options,A')});
 await form.getByRole('button',{name:'Upload question bank',exact:true}).click();
 await expect(form.getByRole('alert')).toBeVisible();
 let state=await(await request.get(fixture+'/__fixture/state')).json();expect(state.storageWrites).toBe(0);expect(state.uploadWrites).toBe(0);
 const csv='section,question,option_a,option_b,option_c,option_d,answer\nGeneral English,Choose Alpha.,Alpha,Beta,Gamma,Delta,A\n';
 await form.locator('[name=file]').setInputFiles({name:'upload-regression.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await page.evaluate(()=>window.addEventListener('beforeunload',()=>{const form=document.querySelector('form.qb-drop');sessionStorage.setItem('qa-upload-handoff',JSON.stringify({busy:form?.getAttribute('aria-busy'),message:form?.querySelector('[role="status"]')?.textContent}));},{once:true}));
 let release!:()=>void;const refreshGate=new Promise<void>(resolve=>{release=resolve;});
 let requested!:()=>void;const navigating=new Promise<void>(resolve=>{requested=resolve;});
 await page.route('**/admin/question-banks*',async route=>{if(route.request().isNavigationRequest()){requested();await refreshGate;}await route.continue();});
 try{
  await form.getByRole('button',{name:'Upload question bank',exact:true}).click({noWaitAfter:true});
  await navigating;
  state=await(await request.get(fixture+'/__fixture/state')).json();expect(state.uploadWrites).toBe(1);expect(state.storageWrites).toBe(1);
  const bank=state.banks.find((b:any)=>b.file_name==='upload-regression.csv');expect(bank.status).toBe('parsed');expect(bank.imported_test_id).toBeNull();
 }finally{release();}
 await expect(page).toHaveURL(/\/admin\/question-banks$/);
 await expect(page.getByRole('row').filter({hasText:'upload-regression.csv'})).toContainText('Ready');
 // Capture in the browser's beforeunload callback: automation evaluations can
 // wait for the replacement document instead of reading a page mid-navigation.
 expect(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('qa-upload-handoff')||'null'))).toEqual({busy:'false',message:'Saved 1 question as a private bank. No mock has been published.'});
});

test('lost upload acknowledgement recovers and safe retries do not duplicate a bank',async({page,request})=>{
 await login(page,true);await page.goto('/admin/question-banks');const form=page.locator('form.qb-drop');
 await form.getByRole('combobox',{name:'Mock type',exact:true}).selectOption('daily_practice');
 await form.getByRole('combobox',{name:'Paper difficulty',exact:true}).selectOption('easy');
 await form.locator('[name=file]').setInputFiles({name:'lost-response.csv',mimeType:'text/csv',buffer:Buffer.from('section,question,option_a,option_b,option_c,option_d,answer\nGeneral English,Choose Alpha.,Alpha,Beta,Gamma,Delta,A\n')});
 // Keep native multipart serialization (route.fetch can omit WebKit file bytes).
 // Lose only the acknowledgement after the real request has committed.
 let ackStatus=0;page.on('response',response=>{if(response.url().endsWith('/api/admin/question-banks/upload')&&response.request().method()==='POST')ackStatus=response.status();});
 await page.evaluate(()=>{const send=window.fetch;window.fetch=async(input,options)=>{const response=await send(input,options);if(input==='/api/admin/question-banks/upload'&&options?.method==='POST'){window.fetch=send;await response.arrayBuffer();throw new TypeError('Synthetic lost upload acknowledgement');}return response;};});
 await form.getByRole('button',{name:'Upload question bank',exact:true}).click();
 await expect(page.getByRole('row').filter({hasText:'lost-response.csv'})).toContainText('Ready');await expect(form).toHaveAttribute('aria-busy','false');
 let state=await(await request.get(fixture+'/__fixture/state')).json();const bank=state.banks.find((b:any)=>b.file_name==='lost-response.csv');
 expect(ackStatus).toBe(200);
 expect(state.uploadWrites).toBe(1);expect(state.storageWrites).toBe(1);
 const csv='section,question,option_a,option_b,option_c,option_d,answer\nGeneral English,Choose Alpha.,Alpha,Beta,Gamma,Delta,A\n';
 const retry=await page.request.post('/api/admin/question-banks/upload',{headers:{origin:'https://localhost:3100'},multipart:{upload_id:bank.id,exam_slug:'snap',mock_type:'daily_practice',difficulty:'easy',file:{name:'lost-response.csv',mimeType:'text/csv',buffer:Buffer.from(csv)}}});
 expect(retry.status()).toBe(200);expect((await retry.json()).bankId).toBe(bank.id);
 state=await(await request.get(fixture+'/__fixture/state')).json();expect(state.uploadWrites).toBe(1);expect(state.storageWrites).toBe(1);
});

test('correcting upload selections on a later bank page saves once and returns to newest records',async({page,request})=>{
 await login(page,true);await page.goto('/admin/question-banks?page=2');const form=page.locator('form.qb-drop');
 await form.getByRole('combobox',{name:'Exam',exact:true}).selectOption('xat');
 await form.getByRole('combobox',{name:'Mock type',exact:true}).selectOption('daily_practice');
 await form.getByRole('combobox',{name:'Paper difficulty',exact:true}).selectOption('easy');
 await form.locator('[name=file]').setInputFiles({name:'exam-retry.csv',mimeType:'text/csv',buffer:Buffer.from('section,question,option_a,option_b,option_c,option_d,answer\nGeneral English,Choose Alpha.,Alpha,Beta,Gamma,Delta,A\n')});
 await form.getByRole('button',{name:'Upload question bank',exact:true}).click();await expect(form.getByRole('alert')).toBeVisible();
 await form.getByRole('combobox',{name:'Exam',exact:true}).selectOption('snap');
 await form.getByRole('button',{name:'Upload question bank',exact:true}).click();
 await expect(page).toHaveURL(/\/admin\/question-banks$/);await expect(page.getByRole('row').filter({hasText:'exam-retry.csv'})).toContainText('Ready');
 const state=await(await request.get(fixture+'/__fixture/state')).json();expect(state.uploadWrites).toBe(1);expect(state.storageWrites).toBe(1);expect(state.banks.find((b:any)=>b.file_name==='exam-retry.csv').exam_slug).toBe('snap');
});

test('slow streamed results hydrate while the shared header is used',async({page,request})=>{
 test.setTimeout(180000);const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await login(page);await begin(page);
 await page.getByRole('button',{name:'End test',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Submit test',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();const result=page.url();
 await request.post(fixture+'/__fixture/render-latency',{data:{ms:350}});
 for(let i=0;i<6;i++){
  await page.goto(result,{waitUntil:'commit'});
  // This control is in the shared header at both viewport sizes. A global
  // search locator can resolve to the footer when mobile navigation is closed.
  await page.getByRole('button',{name:/^Switch to (dark|light) theme$/}).click();
  await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
 }
 expect(errors).toEqual([]);
});

test('all ten original XAT banks create mocks and complete save, clear, review and result workflows',async({page,request})=>{
 test.setTimeout(240000);
 await request.post(fixture+'/__fixture/original-banks');
 await login(page,true);await page.goto('/admin/question-banks');
 for(const bank of originalBanks){
  const row=page.getByRole('row').filter({hasText:bank.file_name});
  await row.getByRole('button',{name:'Create mock',exact:true}).click();
  await row.locator('[name=test_name]').fill('Original XAT '+bank.key);
  await row.locator('[name=test_slug]').fill('xat-original-'+bank.key.toLowerCase());
  await row.locator('[name=duration_minutes]').fill(String(bank.duration_minutes));
  await row.getByRole('button',{name:'Generate mock from these questions',exact:true}).click();
  await expect(row).toContainText('Mock created');
 }
 await page.goto('/xat-mock-test');
 const formats=page.getByRole('group',{name:'Practice format'});
 for(const [name,count,kind]of [['Sectional',4,'sprint'],['Daily practice',5,'daily']] as const){
  const button=formats.getByRole('button',{name:new RegExp('^'+name+':')});
  if(await button.isVisible())await button.click();else await page.locator('.mock-format-mobile select').selectOption(kind);
  await expect(page.getByText(count+' matching papers',{exact:true})).toBeVisible();
 }
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await login(page);
 for(const bank of originalBanks){
  await page.goto('/tests/xat-original-'+bank.key.toLowerCase());
  if(bank.key!=='F')await expect(page.getByText('There is no unanswered-question penalty in this short practice paper.')).toBeVisible();
  await begin(page,'xat-original-'+bank.key.toLowerCase());
  const current=page.getByRole('region',{name:'Current question'});
  await expect(current.locator('.opt')).toHaveCount(5);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  await current.locator('.opt').nth(4).click();
  await expect(current.locator('.opt').nth(4)).toHaveClass(/is-draft/);
  await page.getByRole('button',{name:'Save & next',exact:true}).click();
  await page.getByRole('button',{name:'Previous',exact:true}).click();
  await expect(current.locator('.opt').nth(4)).toHaveClass(/is-on/);
  await page.getByRole('button',{name:'Clear response',exact:true}).click();
  await expect(current.locator('.is-on')).toHaveCount(0);
  await current.locator('.opt').nth(4).click();
  await page.getByRole('button',{name:'Mark for review & next',exact:true}).click();
  await expect(page.locator('[aria-label^="Question 1,"]')).toHaveClass(/st-am/);
  await page.reload();await expect(current).toBeVisible();
  if(bank.key==='F'){
   await expect(page.getByRole('tab',{name:/General Knowledge/})).toBeDisabled();
   await request.post(fixture+'/__fixture/part-two');await page.reload();
   await expect(page.getByRole('tab',{name:/General Knowledge/})).toHaveAttribute('aria-selected','true');
   await expect(page.getByRole('tab',{name:/Verbal Ability/})).toBeDisabled();
   await current.locator('.opt').nth(4).click();await page.getByRole('button',{name:'Save & next',exact:true}).click();
  }
  await page.getByRole('button',{name:'End test',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Submit test',exact:true}).click();
  await expect(page).toHaveURL(/\/results\//);
  await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
  if(bank.key==='SG'||bank.key==='D5'){
   await expect(page.getByText(/GK score/)).toBeVisible();
   await expect(page.getByText(/Part 1 score/)).toHaveCount(0);
  }
  await expect(page.locator('#solutions .rev-grid button')).toHaveCount(bank.question_count);
  const stored=await(await request.get(fixture+'/__fixture/state')).json();
  const attempt=stored.attempts[0];
  expect(attempt.status).toBe('submitted');expect(attempt.total_questions).toBe(bank.question_count);
  expect(stored.answers[attempt.id].filter((q:any)=>q.selected_index!==null).length).toBe(bank.key==='F'?2:1);
  expect(attempt.score_breakdown.maximum).toBe(bank.key==='F'?75:bank.question_count);
  await page.reload();await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
 }
 await page.goto('/dashboard');await expect(page.getByRole('table').locator('tbody > tr')).toHaveCount(10);
});

test('mock publication rejects cross-site requests, guests and student accounts',async({page,request})=>{
 const path='/api/admin/question-banks/publish';
 const crossSite=await request.post(path,{headers:{Origin:'https://example.invalid'},data:{}});
 expect(crossSite.status()).toBe(403);
 const guest=await request.post(path,{headers:{Origin:'https://localhost:3100'},data:{}});
 expect(guest.status()).toBe(401);
 const clockPath='/api/attempts/99000000-0000-4000-8000-000000009999/clock';
 expect((await request.get(clockPath)).status()).toBe(403);
 await login(page);
 const student=await page.request.post(path,{headers:{Origin:'https://localhost:3100'},data:{}});
 expect(student.status()).toBe(403);
 expect((await page.request.get(clockPath)).status()).toBe(403);
});
test('guest navigation and search work on desktop and mobile',async({page})=>{
  await page.goto('/snap-mock-test');
  if(await page.getByRole('button',{name:'Open menu'}).isVisible())await page.getByRole('button',{name:'Open menu'}).click();
  await page.getByRole('navigation',{name:'Main',exact:true}).getByRole('link',{name:'Dashboard',exact:true}).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible();
  await expect(page.getByRole('status').filter({hasText:'dashboard'})).toBeVisible();
  await page.goto('/snap-mock-test');
  if(await page.getByRole('button',{name:'Open menu'}).isVisible())await page.getByRole('button',{name:'Open menu'}).click();
  await page.getByRole('button',{name:'Search website',exact:true}).first().click();
  await page.getByRole('dialog',{name:'Search iLoveMocks'}).getByRole('combobox').fill('XAT');
  await expect(page.getByRole('option').filter({hasText:'XAT mock tests'})).toBeVisible();
});
test('save, clear, review, offline recovery and submission preserve the confirmed answer',async({page,context,request})=>{
  await login(page);await begin(page);
  const current=page.getByRole('region',{name:'Current question'});
  await current.getByRole('button',{name:/Alpha/}).click();
  await expect(page.getByText('Selection not saved. Use Save & next to confirm.')).toBeVisible();
  await page.getByRole('button',{name:'Save & next',exact:true}).click();
  await expect(current).toContainText('Fixture question 2');
  await expect(page.locator('[aria-label^="Question 1,"]')).toHaveClass(/st-a/);
  await page.getByRole('button',{name:'Previous',exact:true}).click();
  await page.getByRole('button',{name:'Clear response',exact:true}).click();
  await expect.poll(async()=>{const s=await(await request.get(fixture+'/__fixture/state')).json();return Object.values(s.answers).flat().some((r:any)=>r.question_id.endsWith('000000000300')&&r.selected_index===null);}).toBe(true);
  await page.getByRole('button',{name:'Save & next',exact:true}).click();
  await context.setOffline(true);await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await current.getByRole('button',{name:/Alpha/}).click();
  await page.getByRole('button',{name:'Mark for review & next',exact:true}).click();
  await expect(current).toContainText('Fixture question 3');
  await expect(page.locator('[aria-label^="Question 2,"]')).toHaveClass(/st-am/);
  await context.setOffline(false);await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect.poll(async()=>{const s=await(await request.get(fixture+'/__fixture/state')).json();return Object.values(s.answers).flat().filter((r:any)=>r.selected_index===0).length;}).toBe(1);
  await page.reload();await expect(current).toBeVisible();
  await page.getByRole('button',{name:'End test',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Submit test',exact:true}).click();
  await expect(page).toHaveURL(/\/results\//);
  await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
  const s=await(await request.get(fixture+'/__fixture/state')).json();
  expect(s.attempts[0].correct_count).toBe(1);expect(s.attempts[0].unattempted_count).toBe(2);
  expect(s.answers[s.attempts[0].id].find((r:any)=>r.question_id.endsWith('000000000300')).selected_index).toBeNull();
  await page.reload();await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
});
test('XAT has five options and locks the timed GK part correctly',async({page,request})=>{
  await login(page);await begin(page,'xat-fixture');
  await expect(page.getByRole('region',{name:'Current question'}).getByRole('button',{name:/Epsilon/})).toBeVisible();
  await expect(page.getByRole('tab',{name:/General Knowledge/})).toBeDisabled();
  await request.post(fixture+'/__fixture/part-two');await page.reload();
  await expect(page.getByRole('tab',{name:/Verbal Ability/})).toBeDisabled();
  await expect(page.getByRole('tab',{name:/General Knowledge/})).toBeEnabled();
});

test('Dashboard paginates history without changing all-time totals',async({page,request})=>{
  await request.post(fixture+'/__fixture/history');await login(page);
  const table=page.getByRole('table');
  await expect(table.locator('tbody > tr')).toHaveCount(20);
  await expect(page.getByText('Page 1 of 3', {exact:false})).toBeVisible();
  await page.getByRole('link',{name:'Next page',exact:true}).click();
  await expect(page).toHaveURL(/page=2/);await expect(page.getByText('Page 2 of 3',{exact:false})).toBeVisible();await expect(table.locator('tbody > tr')).toHaveCount(20);
  await page.getByRole('link',{name:'Next page',exact:true}).click();
  await expect(page).toHaveURL(/page=3/);await expect(page.getByText('Page 3 of 3',{exact:false})).toBeVisible();
  await expect(table.locator('tbody > tr')).toHaveCount(5);
  await expect(page.locator('.stats')).toContainText('45');
});
test('Admin bank pagination and provider failure distinguish unavailable from missing',async({page,request})=>{
  await login(page,true);await page.goto('/admin/question-banks');
  await expect(page.getByRole('table',{name:'Existing question banks'}).locator('tbody > tr')).toHaveCount(20);
  await page.getByRole('link',{name:'Next page',exact:true}).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('Fixture bank 021.csv',{exact:true})).toBeVisible();
  await request.post(fixture+'/__fixture/bank-failure',{data:{enabled:true}});await page.reload();
  await expect(page.getByRole('heading',{name:'We couldn’t load this page'})).toBeVisible();
  await expect(page.getByText('Support reference:',{exact:false})).toBeVisible();
  await expect(page.getByText('Synthetic provider failure')).toHaveCount(0);
  await request.post(fixture+'/__fixture/bank-failure',{data:{enabled:false}});await page.getByRole('button',{name:'Try again',exact:true}).click();
  await expect(page.getByText('Fixture bank 021.csv',{exact:true})).toBeVisible();
});

test('public pages hydrate without console mismatch errors',async({page})=>{
  const failures:string[]=[];page.on('console',message=>{if(/hydrat|didn.t match/i.test(message.text()))failures.push(message.text());});
  for(const route of ['/','/snap-mock-test','/xat-mock-test','/login']){await page.goto(route);await expect(page.getByRole('heading',{level:1})).toBeVisible();}
  expect(failures).toEqual([]);
});

test('guest trial submission stays locked behind account creation',async({page})=>{
 await begin(page);
 await page.getByRole('button',{name:'End test',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Submit test',exact:true}).click();
 await expect(page).toHaveURL(/\/results\//);
 await expect(page.getByRole('dialog').getByRole('heading',{name:'Create an account to see your result'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Review your solutions'})).toHaveCount(0);
});


test('Admin page gate rejects a signed-in student without exposing private panels',async({page})=>{
  await login(page);
  for(const route of ['/admin','/admin/question-banks','/admin/heatmaps']){
    await page.goto(route);await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading',{name:'Your practice dashboard',exact:true})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Admin dashboard',exact:true})).toHaveCount(0);
  }
});


test('original XAT image questions load, enlarge, save and persist into result review',async({page,request},testInfo)=>{
 let recovered=false;await page.route('**/question-assets/xat/**',route=>{if(new URL(route.request().url()).searchParams.has('retry'))recovered=true;return recovered?route.continue():route.abort();});
 await request.post(fixture+'/__fixture/xat-images');await login(page);await begin(page,'xat-fixture');
 const current=page.getByRole('region',{name:'Current question'});
 await expect(current.getByRole('alert')).toContainText('could not load');
 await current.getByRole('button',{name:'Retry image'}).click();
 const original=current.getByRole('img',{name:/Original XAT paper content/});
 await expect(original).toBeVisible();
 await expect.poll(()=>original.evaluate((im:HTMLImageElement)=>im.complete&&im.naturalWidth>0)).toBe(true);
 await current.getByRole('button',{name:'Enlarge question image'}).click();
 const dialog=page.getByRole('dialog',{name:'Enlarged original question'});
 await expect(dialog).toBeVisible();await expect(dialog.getByRole('img')).toBeVisible();
 await dialog.getByRole('button',{name:'Close enlarged image'}).click();await expect(dialog).not.toBeVisible();
 await current.getByRole('button',{name:/Source option 1 /}).click();await page.getByRole('button',{name:'Save & next',exact:true}).click();
 await page.getByRole('button',{name:'Previous',exact:true}).click();await expect(original).toBeVisible();
 await expect(current.getByRole('button',{name:/Source option 1 /})).toHaveClass(/is-on/);
 await page.screenshot({path:testInfo.outputPath('xat-source-question.png'),fullPage:true});
 await request.post(fixture+'/__fixture/part-two');await page.reload();
 await expect(page.getByRole('tab',{name:/General Knowledge/})).toHaveAttribute('aria-selected','true');
 for(let refresh=0;refresh<2;refresh++){
  await page.reload();
  await expect(page.getByRole('tab',{name:/General Knowledge/})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('button',{name:'End test',exact:true})).toBeEnabled();
 }
 await expect(page.getByRole('button',{name:'End test',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'End test',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Submit test',exact:true}).click();
 await expect(page).toHaveURL(/\/results\//);await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
 await expect(page.locator('#solutions').getByRole('img',{name:/Original XAT paper content/})).toBeVisible();
 await expect(page.locator('#solutions .opt.is-correct')).toContainText('Source option 1');
 await page.reload();await expect(page.locator('#solutions').getByRole('img',{name:/Original XAT paper content/})).toBeVisible();
 const overflows=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);expect(overflows).toBe(false);
});
