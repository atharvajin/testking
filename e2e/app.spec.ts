import { test, expect, type Page } from '@playwright/test';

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
 await expect(page.getByRole('button',{name:'End test',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'End test',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Submit test',exact:true}).click();
 await expect(page).toHaveURL(/\/results\//);await expect(page.getByRole('heading',{name:'Review your solutions'})).toBeVisible();
 await expect(page.locator('#solutions').getByRole('img',{name:/Original XAT paper content/})).toBeVisible();
 await expect(page.locator('#solutions .opt.is-correct')).toContainText('Source option 1');
 await page.reload();await expect(page.locator('#solutions').getByRole('img',{name:/Original XAT paper content/})).toBeVisible();
 const overflows=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);expect(overflows).toBe(false);
});
