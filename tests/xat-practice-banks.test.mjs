import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
function load(path){const exports={};runInNewContext(ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});return exports;}
const parser=load('../lib/question-bank-parse.ts'),profiles=load('../lib/exam-profiles.ts');
const manifest=JSON.parse(readFileSync(new URL('../data/xat-practice/manifest.json',import.meta.url),'utf8'));
const audit=JSON.parse(readFileSync(new URL('../data/xat-practice/answer-audit.json',import.meta.url),'utf8'));
const banks=new Map(manifest.banks.map(bank=>{const bytes=readFileSync(new URL('../data/xat-practice/'+bank.file,import.meta.url));return [bank.id,{...bank,bytes,rows:parser.parseCsvBank(bytes.toString('utf8')).sections}];}));
const keyed=(bank,index)=>{const row=banks.get(bank).rows[index-1];return row.options[row.correct_index];};

test('ten original XAT banks import all 225 questions with the promised categories, counts and timing',()=>{
 assert.equal(banks.size,10);assert.equal([...banks.values()].reduce((n,b)=>n+b.rows.length,0),225);
 assert.equal([...banks.values()].filter(b=>b.mock_type==='full_length').length,1);
 assert.equal([...banks.values()].filter(b=>b.mock_type==='sectional_sprint').length,4);
 assert.equal([...banks.values()].filter(b=>b.mock_type==='daily_practice').length,5);
 for(const bank of banks.values()){
  assert.equal(createHash('sha256').update(bank.bytes).digest('hex'),bank.sha256);
  assert.equal(bank.rows.length,bank.question_count);
  const validated=profiles.validateXatPaper(bank.rows,bank.mock_type,2027,bank.duration_minutes);
  assert.equal(validated.length,bank.question_count);
  assert.ok(bank.rows.every(q=>q.options.length===5&&new Set(q.options).size===5&&q.explanation?.length>45&&q.topic));
 }
 const f=banks.get('F');assert.equal(f.duration_minutes,180);assert.deepEqual(f.section_counts,{VALR:26,DM:21,QADI:28,GK:20});
});

test('original questions are distinct, keys survive CSV shuffling, and GK records have sources',()=>{
 const stems=new Set(),ids=new Set();let gk=0;
 assert.equal(audit.length,225);
 for(const entry of audit){
  assert.ok(!ids.has(entry.id));ids.add(entry.id);const row=banks.get(entry.bank).rows[entry.position-1];
  assert.equal(row.options[row.correct_index],entry.answer_text,entry.id);
  const stem=row.stem.toLowerCase().replace(/\s+/g,' ').trim();assert.ok(!stems.has(stem),entry.id);stems.add(stem);
  assert.ok(!row.stem.includes('[[xat-image:')&&!row.stem.includes('[[xat-award:'),'originals contain no PYQ asset/award markers');
  assert.ok(!row.stem.includes('\ufffd')&&!row.explanation.includes('\ufffd'));
  if(entry.section==='GK'){gk++;assert.match(entry.reference_url,/^https:\/\//);assert.ok(!new URL(entry.reference_url).username);}
 }
 assert.equal(gk,50);
 for(const bank of banks.values())for(let i=0;i<5;i++)assert.equal(bank.rows.filter(q=>q.correct_index===i).length,bank.question_count/5,'balanced answer positions in '+bank.id);
 const poem=banks.get('F').rows[12].stem;assert.ok(poem.includes('line breaks are marked by /')&&poem.includes(' / '));
});

const factorial=n=>n<2?1:n*factorial(n-1);
const choose=(n,k)=>factorial(n)/(factorial(k)*factorial(n-k));
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const ratio=(a,b)=>{const d=gcd(a,b);return `${a/d}/${b/d}`;};
const mixedPercent=(a,b)=>{const n=Math.floor(a/b),r=a%b;return r?`${n} ${ratio(r,b)}%`:`${n}%`;};
const money=n=>'Rs '+Math.round(n).toLocaleString('en-US');
const check=(bank,index,text)=>assert.equal(keyed(bank,index),String(text),`${bank}-${index}`);

test('all 62 original Quant/DI keys agree with independently calculated results',()=>{
 let checked=0;const c=(...a)=>{check(...a);checked++;};
 c('F',48,`${30*(3/4)**2}%`);c('F',49,`${Math.round(((.8*1.5*.8+.2)-1)*100)}%`);
 c('F',50,`${2+(1-2/12)/(1/12+1/18)} days`);c('F',51,`${180/((72-18)/3.6)} seconds`);
 c('F',52,`${Math.floor(30/18+30/12)} hours ${Math.round(((30/18+30/12)%1)*60)} minutes`);
 c('F',53,`${2*40*60/(40+60)} km/h`);c('F',54,money(5*2000));c('F',55,money(50/(.1**2)));
 c('F',56,(3**2-2)**2-2);c('F',57,7**3-3*12*7);
 c('F',58,Array.from({length:100},(_,i)=>i+1).filter(n=>n%6===0||n%10===0).length);
 c('F',59,Array.from({length:100},(_,i)=>(i+1)**2).find(n=>n%72===0));c('F',60,String(7n**103n%5n));
 c('F',61,`${Math.sqrt(21*8*7*6)/21} cm`);c('F',62,`${3*(3+Math.hypot(3,4))}π square cm`);c('F',63,ratio(76,12));
 c('F',64,Array.from({length:20},(_,i)=>3+4*i).reduce((a,b)=>a+b));c('F',65,ratio(choose(5,2)+choose(3,2),choose(8,2)));
 c('F',66,factorial(4)/factorial(2));c('F',67,[4,5,6,7,8].find(x=>Math.log2(x-1)+Math.log2(x-3)===3));
 c('F',68,`${(500-25+360-18+300-12).toLocaleString('en-US')} devices`);
 c('F',69,`A, with a ${100*((500-25)/(400-20)-1)}% increase.`);c('F',70,`${Math.round((25/500-12/300)*100)} percentage point`);
 c('F',71,money(120*.9*1000+90*.8*1200+150*800));c('F',72,money(120*.9*1000/120));c('F',73,money(10*1200));
 c('F',74,400-(80*.1+120*.05+100*.08+100*.04));c('F',75,money(80*30+120*25+120*20+80*35));
 c('SQ',1,29**2-2*((7**2-29)/2)**2);c('SQ',2,[-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10].filter(x=>Math.abs(x-2)+Math.abs(x+1)===7).reduce((a,b)=>a+b));
 c('SQ',3,3+3);c('SQ',4,String((3n**2027n+7n**2027n)%10n));c('SQ',5,15+10+12-3*5);
 c('SQ',6,choose(5,2)*choose(4,2)+choose(5,3)*choose(4,1)+choose(5,4));c('SQ',7,factorial(5)*factorial(3));
 const dice=Array.from({length:6},(_,i)=>i+1).flatMap(a=>Array.from({length:6},(_,j)=>[a,j+1]));const six=dice.filter(([a,b])=>a===6||b===6);
 c('SQ',8,ratio(six.filter(([a,b])=>a+b>=10).length,six.length));c('SQ',9,ratio(choose(4,2),2**4));c('SQ',10,6*3);
 c('SQ',11,`${Math.hypot(8,15)/2} cm`);c('SQ',12,`${2*Math.sqrt(13**2-5**2)} cm`);c('SQ',13,`${(10+18)*6/2} square cm`);c('SQ',14,`${(7-1)*(5-1)/2} square units`);
 c('SQ',15,Array.from({length:21},(_,i)=>i-10).filter(x=>x*x-5*x+6<=0).length);c('SQ',16,Math.min(...Array.from({length:21},(_,i)=>{const x=i-10;return x*x-4*x+7;})));
 c('SQ',17,`${Math.round(1/(1/10-1/15))} minutes`);c('SQ',18,mixedPercent(100*((60-42)+(80-60)+(100-70)),60+80+100));
 c('SQ',19,mixedPercent(100*((60-42)-(60*.9-42)),60-42));c('SQ',20,`${Math.round((100-70*1.1)/100*100)}%`);
 c('D1',1,(8*21-17-25)/6);c('D1',2,17+18);c('D1',3,`${15/(60+20)*100}%`);c('D1',4,`${(1200*.75-750)/750*100}%`);
 c('D1',5,`${400-4*(400/5)} metres`);c('D1',6,`${Math.round(1/(1/6-1/10))} days`);c('D1',7,12*180/36);c('D1',8,40-24);
 c('D1',9,ratio(dice.filter(([a,b])=>a+b>=8).length,dice.length));c('D1',10,`${(120+150+180+210)/4} units`);
 c('D4',7,(90-30)/.4);c('D4',8,`${30/(4+6)} hours`);c('D4',9,Math.sqrt(9**2-4*20));c('D4',10,ratio(choose(4,2),choose(10,2)));
 assert.equal(checked,62);
});

test('resource-allocation and weighted-score decisions meet their stated constraints',()=>{
 const bestPair=(budget,costs,benefits)=>{let result={score:-1,indices:[]};for(let mask=1;mask<2**costs.length;mask++){let cost=0,score=0,indices=[];for(let i=0;i<costs.length;i++)if(mask&(1<<i)){cost+=costs[i];score+=benefits[i];indices.push(i);}if(cost<=budget&&score>result.score)result={score,indices};}return result;};
 assert.deepEqual(bestPair(90000,[50000,40000,30000],[400,350,300]),{score:750,indices:[0,1]});assert.match(keyed('F',42),/P and Q.*750/);
 assert.deepEqual(bestPair(90000,[65000,40000,30000],[400,350,300]),{score:650,indices:[1,2]});assert.match(keyed('F',44),/Q and R.*650/);
 assert.equal(700*12+300*14,12600);assert.match(keyed('F',30),/700 from K and 300 from L.*12,600/);
 check('F',32,money(700*12+300*16-12800)+'.');
 const weighted=(t,p)=>.6*t+.4*p;assert.ok(weighted(80,85)>weighted(90,60)&&weighted(80,85)>weighted(75,90));assert.match(keyed('SD',1),/B.*82/);
 assert.ok(weighted(78,90)>weighted(80,85));assert.match(keyed('SD',3),/C.*82.8/);
 for(const index of [4,6])assert.match(keyed('SD',index),new RegExp((40*20+20*25).toLocaleString('en-US')));
 assert.deepEqual(bestPair(4,[3,2,2],[24000,18000,16000]),{score:34000,indices:[1,2]});assert.match(keyed('SD',16),/V and W.*34,000/);
 assert.deepEqual(bestPair(5,[3,2,2],[24000,18000,16000]),{score:42000,indices:[0,1]});assert.match(keyed('SD',18),/U and V.*42,000/);
 assert.deepEqual(bestPair(60,[40,30,20],[480,420,260]),{score:740,indices:[0,2]});assert.match(keyed('D3',1),/X and Z.*740/);
 assert.deepEqual(bestPair(50,[40,30,20],[480,420,260]),{score:680,indices:[1,2]});assert.match(keyed('D3',2),/Y and Z.*680/);
 assert.deepEqual(bestPair(60000,[40000,30000,20000],[50,42,30]),{score:80,indices:[0,2]});assert.match(keyed('D4',6),/A and C.*80/);
 assert.equal(Math.round((.8*1.5-1)*100),20);assert.match(keyed('F',20),/increases by 20%/);
});
