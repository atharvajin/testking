import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
function load(path){const exports={};runInNewContext(ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});return exports;}
const parser=load('lib/question-bank-parse.ts'),profiles=load('lib/practice-exams.ts');
const manifest=JSON.parse(read('data/upcoming-exams/manifest.json'));
const audit=JSON.parse(read('data/upcoming-exams/answer-audit.json'));
const normalize=text=>text.normalize('NFKC').toLocaleLowerCase('en-IN').replace(/\s+/g,' ').trim();
const banks=manifest.banks.map(bank=>({...bank,rows:parser.parseCsvBank(read('data/upcoming-exams/'+bank.file)).sections}));

test('starter banks contain 740 separate questions across 3 full papers, 13 sectionals and 15 daily sets',()=>{
 assert.equal(banks.length,31);assert.equal(banks.filter(b=>b.mock_type==='full_length').length,3);
 assert.equal(banks.filter(b=>b.mock_type==='sectional_sprint').length,13);assert.equal(banks.filter(b=>b.mock_type==='daily_practice').length,15);
 const seen=new Set();
 for(const bank of banks){
  assert.equal(createHash('sha256').update(readFileSync(new URL('../data/upcoming-exams/'+bank.file,import.meta.url))).digest('hex'),bank.sha256);
  assert.equal(bank.rows.length,bank.question_count);
  const validated=profiles.validatePracticePaper(bank.rows,bank.exam_slug,bank.mock_type,bank.exam_year,bank.duration_minutes,bank.correct_mark,bank.wrong_mark);
  assert.equal(validated.length,bank.rows.length);
  if(bank.mock_type==='sectional_sprint')assert.equal(bank.rows.length,20);
  if(bank.mock_type==='daily_practice')assert.equal(bank.rows.length,10);
  const counts=Array.from({length:bank.options},(_,i)=>bank.rows.filter(q=>q.correct_index===i).length);
  assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
  for(const q of bank.rows){
   const key=normalize(q.stem);assert.ok(!seen.has(key),'Repeated question: '+q.stem);seen.add(key);
   assert.equal(q.options.length,bank.options);assert.equal(new Set(q.options).size,bank.options);
   assert.ok(q.explanation?.length>35&&q.topic);assert.ok(!q.stem.includes('\ufffd'));
   const record=Object.values(audit).find(record=>normalize(record.question)===key);
   assert.ok(record);assert.equal(record.occurrences.length,1);assert.equal(q.options[q.correct_index],record.answer);
  }
 }
 const old=JSON.parse(read('data/xat-practice/manifest.json'));
 for(const bank of old.banks)for(const q of parser.parseCsvBank(read('data/xat-practice/'+bank.file)).sections)assert.ok(!seen.has(normalize(q.stem)),'Repeated from XAT: '+q.stem);
 assert.equal(seen.size,740);assert.equal(manifest.unique_questions,740);assert.equal(manifest.question_appearances,740);
 // Every reading-passage group stays in one bank, even though it has four questions.
 const cases=new Map();for(const record of Object.values(audit))if(record.proof?.kind==='reading'){
  const name=record.proof.case,bank=record.occurrences[0].bank;
  if(cases.has(name))assert.equal(cases.get(name),bank);else cases.set(name,bank);
 }assert.equal(cases.size,12);
});

test('historical paper rules are distinct from upcoming patterns and unsupported formats are refused',()=>{
 assert.equal(profiles.practiceEdition('mah-mba-cet',2026).minutes,150);
 assert.equal(profiles.practiceEdition('mah-mba-cet',2026).sections.reduce((n,s)=>n+s.count,0),200);
 assert.equal(profiles.practiceEdition('mah-mba-cet',2027).minutes,120);
 assert.equal(profiles.practiceEdition('ssc-gd',2027),undefined);
 assert.equal(profiles.practiceEdition('jee-main',2027),undefined);
 for(const bank of banks.filter(b=>b.mock_type==='full_length')){
  const args=[bank.exam_slug,bank.mock_type,bank.exam_year,bank.duration_minutes,bank.correct_mark,bank.wrong_mark];
  assert.throws(()=>profiles.validatePracticePaper(bank.rows.slice(1),...args),/requires/);
  assert.throws(()=>profiles.validatePracticePaper(bank.rows,...args.slice(0,3),bank.duration_minutes+1,bank.correct_mark,bank.wrong_mark),/requires/);
  assert.throws(()=>profiles.validatePracticePaper(bank.rows,...args.slice(0,4),bank.correct_mark+1,bank.wrong_mark),/marking/);
 }
 const example=banks[0].rows[0];assert.throws(()=>profiles.normalizePracticeSections([{...example,section_name:'Unrecognised'}],'cmat'),/Unknown/);
 assert.throws(()=>profiles.normalizePracticeSections([{...example,options:['A','B','C','D','E']}],'cmat'),/4 distinct/);
});

test('each exam offers all three editorial difficulty levels and stored paper labels match the final question mix',()=>{
 for(const exam of profiles.PRACTICE_EXAMS){
  const labels=new Set(banks.filter(bank=>bank.exam_slug===exam.slug).map(bank=>bank.difficulty));
  assert.deepEqual([...labels].sort(),['easy','hard','medium']);
 }
 for(const bank of banks){
  const counts={easy:0,medium:0,hard:0};for(const row of bank.rows)counts[row.difficulty]++;
  for(const label of Object.keys(counts))assert.equal(counts[label],bank.difficulty_counts[label]??0);
  const total=bank.rows.length,expected=counts.easy/total>=.6&&counts.hard/total<=.1?'easy':counts.hard/total>=.4&&counts.easy/total<=.2?'hard':'medium';
  assert.equal(bank.difficulty,expected);assert.match(bank.difficulty_status,/provisional editorial/);
  if(bank.id.endsWith('daily-1'))assert.equal(bank.difficulty,'easy');
  if(bank.id.endsWith('daily-5'))assert.equal(bank.difficulty,'hard');
 }
 for(const record of Object.values(audit)){assert.ok(['easy','medium','hard'].includes(record.difficulty));assert.ok(record.difficulty_rationale.length>30);}
});

const fraction=x=>{const parts=String(x).split('/').map(Number);return parts[0]/(parts[1]??1);};
const gcd=(a,b)=>b?gcd(b,a%b):a;
const choose=(n,k)=>k===0?1:choose(n-1,k-1)*n/k;
test('174 Quant and Elementary Math answers independently satisfy their problem data',()=>{
 let checked=0;for(const record of Object.values(audit)){
  if(record.proof?.kind!=='numeric')continue;
  checked++;const {family,args:a,value:[n,d]}=record.proof;let expected;
  switch(family){
   case 'Percentage amount':expected=a[0]*a[1]/100;break;
   case 'Ratio sharing':expected=a[0]*a[1]/(a[1]+a[2]);break;
   case 'Mean':expected=a.reduce((x,y)=>x+y,0)/a.length;break;
   case 'Profit percentage':expected=(fraction(a[1])/a[0]-1)*100;break;
   case 'Discount price':expected=a[0]-a[0]*a[1]/100;break;
   case 'Simple interest':expected=a[0]*a[1]/100*a[2];break;
   case 'Travel time':expected=a[0]/a[1];break;
   case 'Combined work':expected=1/(1/a[0]+1/a[1]);break;
   case 'LCM':{let multiple=Math.max(...a);while(multiple%a[0]||multiple%a[1])multiple++;expected=multiple;break;}
   case 'Rectangle perimeter':expected=a[0]+a[1]+a[0]+a[1];break;
   case 'Linear equation':assert.equal((n/d)*a[0]+a[1],a[2]);expected=n/d;break;
   case 'Triangle area':expected=a[0]*a[1]*.5;break;
   case 'Cube volume':expected=a[0]*a[0]*a[0];break;
   case 'Percentage increase':expected=(a[1]-a[0])/a[0]*100;break;
   case 'Passing a pole':expected=a[0]/a[1];break;
   case 'Fraction addition':expected=fraction(a[0])+fraction(a[1]);break;
   case 'Arithmetic progression':expected=Array.from({length:a[2]},(_,i)=>a[0]+i*a[1]).reduce((x,y)=>x+y,0);break;
   case 'Probability without replacement':{let wins=0,total=0;for(let i=0;i<a[0]+a[1];i++)for(let j=0;j<i;j++){total++;if(i<a[0]&&j<a[0])wins++;}expected=wins/total;break;}
   case 'Combinations':expected=choose(a[0],a[1]);break;
   case 'Algebraic identities':{const root=Math.sqrt(a[0]**2-4*a[1]),x=(a[0]+root)/2,y=(a[0]-root)/2;expected=x*x+y*y;break;}
   case 'Remainders':expected=Number(BigInt(a[0])**BigInt(a[1])%BigInt(a[2]));break;
   case 'Equal-distance average speed':expected=2/(1/a[0]+1/a[1]);break;
   case 'Compound interest':{let amount=a[0];for(let i=0;i<a[2];i++)amount*=1+a[1]/100;expected=amount-a[0];break;}
   case 'Table total':expected=a.reduce((x,y)=>x+y,0);break;
   case 'Successive discounts':expected=a[0]*(1-a[1]/100)*(1-a[2]/100);break;
   case 'Two-set inclusion-exclusion':expected=a[0]-(a[1]-a[3])-(a[2]-a[3])-a[3];break;
   case 'Age equations':assert.equal(n/d+(n/d+a[1]),a[0]);expected=n/d;break;
   case 'Grid rectangles':{let count=0;for(let x=0;x<a[0];x++)for(let xx=x+1;xx<=a[0];xx++)for(let y=0;y<a[1];y++)for(let yy=y+1;yy<=a[1];yy++)count++;expected=count;break;}
   case 'Revenue and profit':expected=a[0]*a[1]-a[2];break;
   case 'Cuboid surface area':expected=a[0]*a[1]*2+a[1]*a[2]*2+a[0]*a[2]*2;break;
   case 'Data interpretation':{
    const sum=col=>a.rows.reduce((n,row)=>n+row[col],0),income=()=>a.rows.reduce((n,row)=>n+row[a.quantity]*row[a.price],0);
    if(a.operation==='column-total')expected=sum(a.column);
    else if(a.operation==='growth-percent')expected=(sum(a.end)-sum(a.start))/sum(a.start)*100;
    else if(a.operation==='revenue')expected=income();
    else if(a.operation==='row-revenue-difference')expected=a.rows[a.first][a.quantity]*a.rows[a.first][a.price]-a.rows[a.second][a.quantity]*a.rows[a.second][a.price];
    else if(a.operation==='weighted-price')expected=income()/sum(a.quantity);
    else if(a.operation==='column-difference')expected=sum(a.first)-sum(a.second);
    else if(a.operation==='column-ratio-percent')expected=sum(a.numerator)/sum(a.denominator)*100;
    else if(a.operation==='cell-ratio')expected=a.rows[a.first[0]][a.first[1]]/a.rows[a.second[0]][a.second[1]];
    else if(a.operation==='target-gap')expected=sum(a.denominator)*a.target[0]/a.target[1]-sum(a.numerator);
    else if(a.operation==='fare-revenue')expected=sum(0)*a.fares[0]+sum(1)*a.fares[1];
    else if(a.operation==='average-fare')expected=(sum(0)*a.fares[0]+sum(1)*a.fares[1])/(sum(0)+sum(1));
    else if(a.operation==='fare-discount')expected=sum(a.column)*a.fare*a.discount[0]/a.discount[1];
    else if(a.operation==='passenger-percentage')expected=sum(a.column)/(sum(0)+sum(1))*100;
    else assert.fail(a.operation);
    break;
   }
   default:assert.fail(family);
  }assert.ok(Math.abs(n/d-expected)<1e-7,record.question);
 }assert.equal(checked,154);
 const manual=Object.values(audit).filter(record=>record.proof?.kind==='elementary').sort((a,b)=>a.proof.item-b.proof.item);
 const expected=[250*.18,40*3/8,(12+18+20+30)/4,(1000-800)/800*100,600*.85,2000*.05*3,150/3,1/(1/12+1/6),12*18/gcd(12,18),gcd(24,36),2*(14+6),9**2,(28-7)/3,3/4*2/5,(100-80)/80*100,72*1000/3600,450/.9,120*(1-3/8),[3,7,8,12,20].sort((a,b)=>a-b)[2],180/12];
 assert.equal(manual.length,20);manual.forEach((record,i)=>{const numeric=record.answer.match(/-?\d+(?:\/\d+)?(?:\.\d+)?/)[0];assert.ok(Math.abs(fraction(numeric)-expected[i])<1e-8,record.question);});
});

function* permutations(items){if(!items.length){yield [];return;}for(let i=0;i<items.length;i++)for(const tail of permutations(items.filter((_,j)=>i!==j)))yield [items[i],...tail];}
test('all 156 independent arrangement cases have exactly one solution and correct keys',()=>{
 const solved=new Map();let checked=0;
 for(const record of Object.values(audit))if(record.proof?.kind==='ordering'){
  const p=record.proof,key=JSON.stringify(p.clues);let order=solved.get(key);
  if(!order){const solutions=[...permutations(p.names)].filter(order=>p.clues.every(([op,a,b,n])=>op==='before'?order.indexOf(a)<order.indexOf(b):op==='distance'?order.indexOf(b)-order.indexOf(a)===n:order.indexOf(a)===n));assert.equal(solutions.length,1);order=solutions[0];solved.set(key,order);}
  const q=p.query,answer=q.op==='rank'?String(order.indexOf(q.item)+1):q.op==='next'?order[order.indexOf(q.item)+1]:q.op==='occupant'?order[q.position]:String(Math.abs(order.indexOf(q.left)-order.indexOf(q.right))-1);
  assert.equal(answer,record.answer);checked++;
 }assert.equal(solved.size,156);assert.equal(checked,156);
});

test('33 new grid keys preserve the stated rotation, reflection or cell-state operation',()=>{
 let checked=0;for(const record of Object.values(audit))if(record.proof?.kind==='grid'){
  const {cells,operation}=record.proof;const out=Array.from({length:3},()=>Array(3));
  for(let r=0;r<3;r++)for(let c=0;c<3;c++){
   if(operation==='clockwise')out[c][2-r]=cells[r][c];
   else if(operation==='counterclockwise')out[2-c][r]=cells[r][c];
   else if(operation==='half-turn')out[2-r][2-c]=cells[r][c];
   else if(operation==='vertical reflection')out[r][2-c]=cells[r][c];
   else if(operation==='horizontal reflection')out[2-r][c]=cells[r][c];
   else if(operation==='diagonal reflection')out[c][r]=cells[r][c];
   else out[r][c]=cells[r][c]==='X'?'.':'X';
  }assert.equal(out.map(row=>row.join('')).join('/'),record.answer);checked++;
 }assert.equal(checked,33);
});

function fn(file,name){const sql=read('supabase/migrations/'+file),start=sql.search(new RegExp('create (?:or replace )?function '+name.replaceAll('.','\\.')+'\\('));assert.ok(start>=0,name);return sql.slice(start,sql.indexOf('$$;',start)+3);}
test('isolated database publishes all 31 banks, enforces patterns and rejects cross-format question reuse',async()=>{
 const db=new PGlite();try{
  await db.exec(read('tests/fixtures/mcq-exams.sql'));
  for(const [file,name]of [['20261202062839_harden_exam_attempts.sql','public.seed_mock'],['20261204103846_repair_admin_workflows.sql','private.admin_upload_question_bank']])await db.exec(fn(file,name));
  const complete=read('supabase/migrations/20261205231542_complete_exam_workflows.sql'),start=complete.indexOf('do $$');await db.exec(complete.slice(start,complete.indexOf('end $$;',start)+7));
  await db.exec(fn('20261205231542_complete_exam_workflows.sql','private.admin_publish_question_bank'));
  await db.exec(fn('20261207070024_security_checklist_core.sql','private.shuffle_attempt_options'));
  await db.exec(fn('20261202090000_analytics_and_timing.sql','private.save_exam_progress'));
  await db.exec('begin;'+read('supabase/migrations/20261211010000_xat_exam_support.sql')+'commit;');
  await db.exec('begin;'+read('supabase/migrations/20261221010000_upcoming_mcq_exams.sql')+'commit;');
  const first=banks[0],rows=profiles.normalizePracticeSections(first.rows,first.exam_slug);
  const details=b=>({exam_slug:b.exam_slug,exam_name:b.exam_name,exam_year:b.exam_year,test_slug:b.id,test_name:b.id,duration_minutes:b.duration_minutes,correct_mark:b.correct_mark,wrong_mark:b.wrong_mark,mock_type:b.mock_type,difficulty:b.difficulty});
  const upload=b=>db.query('select private.admin_upload_question_bank($1) result',[{...details(b),sections:profiles.normalizePracticeSections(b.rows,b.exam_slug)}]);
  await assert.rejects(upload(first),/Admin verification/);
  await db.exec("select set_config('test.admin','yes',false)");
  const fullTests=[];
  for(const bank of banks){
   const inserted=(await db.query("insert into public.question_banks(id,status,mock_type,parsed_sections,exam_slug,difficulty) values(gen_random_uuid(),'parsed',$1,$2,$3,$4) returning id",[bank.mock_type,JSON.stringify(profiles.normalizePracticeSections(bank.rows,bank.exam_slug)),bank.exam_slug,bank.difficulty])).rows[0].id;
   const result=(await db.query('select private.admin_publish_question_bank($1,$2) result',[inserted,details(bank)])).rows[0].result;
   assert.equal(result.questionCount,bank.question_count);
   assert.equal((await db.query('select exam_year from public.tests where id=$1',[result.testId])).rows[0].exam_year,bank.exam_year);
   assert.equal((await db.query('select difficulty from public.tests where id=$1',[result.testId])).rows[0].difficulty,bank.difficulty);
   if(bank.mock_type==='full_length')fullTests.push({...bank,testId:result.testId});
  }
  await assert.rejects(upload({...first,id:'bad-count',rows:first.rows.slice(1)}),/requires/);
  await assert.rejects(upload({...first,id:'bad-marks',correct_mark:1}),/marking/);
  await assert.rejects(upload({...first,id:'copied-into-daily',mock_type:'daily_practice',rows:[first.rows[0]]}),/already used/);
  await assert.rejects(upload({...first,id:'repeated-within',mock_type:'daily_practice',rows:[first.rows[0],first.rows[0]]}),/Repeated question/);
  await assert.rejects(db.query('select private.admin_upload_question_bank($1)',[{...details(first),test_slug:'wrong-options',mock_type:'daily_practice',sections:[{...rows[0],stem:'New validation fixture',options:['a','b','c','d','e']}]}]),/four distinct/);
  const marks=(await db.query("select slug,correct_mark,wrong_mark from public.exams where slug in ('cmat','mah-mba-cet','ssc-gd') order by slug")).rows;
  assert.deepEqual(marks.map(e=>[e.slug,Number(e.correct_mark),Number(e.wrong_mark)]),[['cmat',4,-1],['mah-mba-cet',1,0],['ssc-gd',2,-.25]]);
  assert.equal(Number((await db.query("select score from public.attempts where id='00000000-0000-4000-8000-000000000099'")).rows[0].score),42);
  assert.equal((await db.query('select count(*) n from public.questions')).rows[0].n,740);
  await db.exec('alter table public.attempts add column correct_mark numeric;alter table public.attempts add column wrong_mark numeric;alter table public.attempts add column submitted_at timestamptz;');
  await db.exec(fn('20261202062839_harden_exam_attempts.sql','private.submit_exam_attempt'));
  for(const bank of fullTests){
   const attempt=(await db.query("insert into public.attempts(user_id,test_id,total_questions,correct_mark,wrong_mark) values(auth.uid(),$1,$2,$3,$4) returning id",[bank.testId,bank.question_count,bank.correct_mark,bank.wrong_mark])).rows[0].id;
   const snapshot=(await db.query("select jsonb_agg(jsonb_build_object('id',s.id,'slug',s.slug,'questions',(select jsonb_agg(to_jsonb(q) order by q.position) from public.questions q where q.section_id=s.id)) order by s.sort_order) sections from public.sections s where s.test_id=$1",[bank.testId])).rows[0].sections;
   await db.query('insert into private.attempt_content(attempt_id,sections) values($1,$2)',[attempt,JSON.stringify(snapshot)]);
   const questions=snapshot.flatMap(s=>s.questions);
   const answers=questions.slice(0,3).map((q,i)=>({question_id:q.id,selected_index:i===1?(q.correct_index+1)%q.options.length:q.correct_index,marked:false,visited:true,time_ms:1000}));
   await db.query('select private.save_exam_progress($1,$2,0,null)',[attempt,JSON.stringify(answers)]);
   await db.query('select private.save_exam_progress($1,$2,0,null)',[attempt,JSON.stringify([{...answers[2],selected_index:null}])]);
   await db.query("select private.submit_exam_attempt($1,'[]',0,null)",[attempt]);
   const result=(await db.query('select score,correct_count,wrong_count,unattempted_count from public.attempts where id=$1',[attempt])).rows[0];
   assert.equal(Number(result.score),bank.correct_mark+bank.wrong_mark);
   assert.equal(result.correct_count,1);assert.equal(result.wrong_count,1);assert.equal(result.unattempted_count,bank.question_count-2);
  }
 }finally{await db.close();}
});
