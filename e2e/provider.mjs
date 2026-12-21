import {readFileSync} from 'node:fs';
import {originalBanks,validateOriginal} from './xat-original-banks.mjs';
import {upcomingBanks,practiceProfiles,validateUpcoming} from './upcoming-banks.mjs';
const xatSource=JSON.parse(readFileSync(new URL('./xat-source-fixture.json',import.meta.url),'utf8'));
// Synthetic provider contract fixture, deliberately outside the application.
// Auth/CAPTCHA are simulated here; SQL/RLS regressions run separately in PGlite.
// Bind only to loopback. Never accept a real Supabase URL or production keys.
import { createServer } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';
const id=n=>`99000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const exams=['snap','xat'].map((slug,i)=>({id:id(i+1),slug,name:slug.toUpperCase(),tagline:'Isolated browser fixture',status:'live',total_questions:3,duration_minutes:i?180:60,correct_mark:1,wrong_mark:-.25,sort_order:i}));
exams.push(...practiceProfiles.map((p,i)=>({id:id(i+3),slug:p.slug,name:p.name,tagline:p.notice,status:'coming_soon',total_questions:p.sections.reduce((n,s)=>n+s.count,0),duration_minutes:p.minutes,correct_mark:p.correct,wrong_mark:p.wrong,sort_order:i+2})));
const papers=exams.slice(0,2).map((exam,i)=>({id:id(i+101),exam_id:exam.id,slug:i?'xat-fixture':'snap-mock-1',name:exam.name+' browser mock',description:'Synthetic questions for automated testing',status:'live',kind:'full',difficulty:'medium',total_questions:3,duration_minutes:exam.duration_minutes,sort_order:i}));
const sections=exams.slice(0,2).flatMap((exam,i)=>(i?['verbal-ability-logical-reasoning','decision-making','general-knowledge']:['ge']).map((slug,j)=>({id:id(201+i*10+j),test_id:papers[i].id,name:i?['Verbal Ability & Logical Reasoning','Decision Making','General Knowledge'][j]:'General English',slug,question_count:i?1:3,sort_order:j})));
let state;
const storedFiles=new Map();
const initialExams=exams.map(e=>({...e}));
const initialPapers=papers.map(p=>({...p})),initialSections=sections.map(s=>({...s}));
function reset(){storedFiles.clear();state={uploadWrites:0,storageWrites:0,xatImages:false,attempts:[],answers:{},receipts:new Set(),bankFailure:false,banks:Array.from({length:55},(_,i)=>({id:id(1000+i),file_name:`Fixture bank ${String(i+1).padStart(3,'0')}.csv`,mime_type:'text/csv',size_bytes:100,status:'parsed',question_count:3,parse_error:null,created_at:new Date(Date.UTC(2026,0,1,0,0,-i)).toISOString(),imported_test_id:null,archived_at:null,mock_type:'full_length',difficulty:'medium',exam_slug:'snap'}))};}
reset();
const resetBase=reset;
function resetPapers(){exams.splice(0,exams.length,...initialExams.map(e=>({...e})));papers.splice(0,papers.length,...initialPapers.map(p=>({...p})));sections.splice(0,sections.length,...initialSections.map(s=>({...s})));resetBase();}
const user=(email='student@example.invalid')=>({id:email.startsWith('admin')?id(12):email.startsWith('guest')?id(13):id(11),email,aud:'authenticated',role:'authenticated',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:email.startsWith('guest'),user_metadata:{full_name:email.startsWith('admin')?'Fixture Admin':email.startsWith('guest')?'Guest':'Fixture Student'},app_metadata:{provider:'email',providers:['email']},created_at:'2026-01-01T00:00:00Z',factors:email.startsWith('admin')?[{id:id(900),factor_type:'totp',status:'verified'}]:[]});
function token(u){const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');const body=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:u.id,email:u.email,user_metadata:u.user_metadata,is_anonymous:u.is_anonymous,role:'authenticated',aud:'authenticated',aal:u.email.startsWith('admin')?'aal2':'aal1',session_id:id(99),iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+86400});return body+'.'+createHmac('sha256','isolated-browser-fixture-not-a-production-key').update(body).digest('base64url');}
function principal(req){try{const raw=req.headers.authorization?.replace('Bearer ','');const parts=raw.split('.');const claims=JSON.parse(Buffer.from(parts[1],'base64url'));const signature=createHmac('sha256','isolated-browser-fixture-not-a-production-key').update(parts.slice(0,2).join('.')).digest('base64url');return signature===parts[2]&&claims.exp>Date.now()/1000?user(claims.email):null;}catch{return null;}}
function content(attempt){const p=papers.find(p=>p.id===attempt.test_id),xat=p.exam_id===exams[1].id;if(p.original||p.practice)return {test_name:p.name,test_slug:p.slug,exam_name:exams.find(e=>e.id===p.exam_id).name,server_now:new Date().toISOString(),exam_rules:p.rules,sections:sections.filter(s=>s.test_id===p.id).map(s=>({...s,questions:s.questions.map(({correct_index,explanation,...q})=>({...q,...(attempt.status==='submitted'?{correct_index,explanation}:{})}))}))};return {test_name:p.name,test_slug:p.slug,exam_name:xat?'XAT':'SNAP',server_now:new Date().toISOString(),...(xat?{exam_rules:{exam_slug:'xat',year:2027,part1_seconds:10200,gk_seconds:600,free_skips:12,skip_penalty:.1}}:{}),sections:sections.filter(s=>s.test_id===p.id).map((s,j)=>({...s,questions:Array.from({length:xat?1:3},(_,i)=>({id:id(300+(xat?10+j:i)),position:i+1,stem:xat&&state.xatImages&&j===0?xatSource.stem:`Fixture question ${xat?j+1:i+1}: choose Alpha.`,options:xat&&state.xatImages&&j===0?xatSource.options:xat?['Alpha','Beta','Gamma','Delta','Epsilon']:['Alpha','Beta','Gamma','Delta'],topic:'Fixture topic',difficulty:'medium',...(attempt.status==='submitted'?{correct_index:0,explanation:'Alpha is the synthetic correct answer.'}:{})}))}))};}
function start(u,testId){const now=new Date(),p=papers.find(p=>p.id===testId);const a={id:randomUUID(),user_id:u.id,test_id:testId,status:'in_progress',started_at:now.toISOString(),submitted_at:null,deadline_at:new Date(+now+p.duration_minutes*60000).toISOString(),submit_after:now.toISOString(),correct_mark:exams.find(e=>e.id===p.exam_id).correct_mark,wrong_mark:exams.find(e=>e.id===p.exam_id).wrong_mark,total_questions:p.total_questions,tab_switches:0,last_question_id:null,score:null,correct_count:null,wrong_count:null,unattempted_count:null,tests:{name:p.name,slug:p.slug}};state.attempts.unshift(a);state.answers[a.id]=[];return a;}
function save(a,rows){for(const row of rows||[]){const prev=state.answers[a.id].find(r=>r.question_id===row.question_id);if(prev)Object.assign(prev,{...row,time_ms:(prev.time_ms||0)+(row.time_ms||0)});else state.answers[a.id].push({...row});}}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1:54329');
  const reply=(data,status=200,headers={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store',...headers});res.end(data===undefined?'':JSON.stringify(data));};
  try{
    const chunks=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>4*1024*1024)return reply({},413);chunks.push(chunk);}
    const raw=Buffer.concat(chunks),body=raw.length&&(req.headers['content-type']||'').includes('application/json')?JSON.parse(raw.toString()):{};
    if(url.pathname==='/health')return reply({ok:true});
    if(url.pathname==='/__fixture/xat-images'){state.xatImages=true;return reply({ok:true});}
    if(url.pathname==='/__fixture/reset'){resetPapers();return reply({ok:true});}
    if(url.pathname==='/__fixture/original-banks'){resetPapers();state.banks=originalBanks.map(b=>({...b,status:'parsed',size_bytes:100,mime_type:'text/csv',difficulty:'medium',created_at:'2026-12-18T00:00:00Z',archived_at:null,imported_test_id:null}));return reply({ok:true});}
    if(url.pathname==='/__fixture/upcoming-banks'){resetPapers();state.banks=upcomingBanks.map(b=>({...b,status:'parsed',size_bytes:100,mime_type:'text/csv',difficulty:b.difficulty,created_at:'2026-12-21T00:00:00Z',archived_at:null,imported_test_id:null}));return reply({ok:true});}
    if(url.pathname==='/__fixture/state')return reply({...state,receipts:state.receipts.size});
    if(url.pathname==='/__fixture/bank-failure'){state.bankFailure=Boolean(body.enabled);return reply({ok:true});}
    if(url.pathname==='/__fixture/render-latency'){state.renderLatency=Math.min(2000,Math.max(0,Number(body.ms)||0));return reply({ok:true});}
    if(url.pathname==='/__fixture/history'){const u=user();for(let i=0;i<45;i++){const a=start(u,papers[0].id);a.status='submitted';a.score=i%3;a.correct_count=i%3;a.wrong_count=0;a.unattempted_count=3-i%3;a.started_at=new Date(Date.UTC(2026,0,1,0,0,-i)).toISOString();}return reply({ok:true});}
    if(url.pathname==='/__fixture/part-two'){const a=state.attempts[0];a.deadline_at=new Date(Date.now()+599000).toISOString();a.started_at=new Date(Date.now()-10201000).toISOString();return reply({ok:true});}
    if(url.pathname.startsWith('/auth/v1/')){
      if(url.pathname.endsWith('/token')||url.pathname.endsWith('/signup')){if(body.password==='wrong')return reply({error:'invalid_grant',error_description:'Invalid credentials'},400);const u=user(body.email||'guest@example.invalid');return reply({access_token:token(u),refresh_token:randomUUID(),token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user:u});}
      if(url.pathname.endsWith('/user')){const u=principal(req);return u?reply(u):reply({message:'Invalid token'},401);}
      if(url.pathname.endsWith('/logout'))return reply({});
      return reply({message:'Unsupported fixture auth call'},400);
    }
    const u=principal(req);
    if(state.renderLatency&&((req.method==='GET'&&['/rest/v1/question_banks','/rest/v1/attempts'].includes(url.pathname))||url.pathname==='/rest/v1/rpc/get_exam_content'))await new Promise(resolve=>setTimeout(resolve,state.renderLatency));
    if(url.pathname.startsWith('/storage/v1/object/question-banks/')){
      if(!u?.email.startsWith('admin'))return reply({message:'Administrator required'},403);
      const path=decodeURIComponent(url.pathname.slice('/storage/v1/object/question-banks/'.length));
      if(req.method==='POST'){
        if(storedFiles.has(path))return reply({statusCode:'409',message:'The resource already exists'},409);
        storedFiles.set(path,raw);state.storageWrites++;return reply({Key:'question-banks/'+path},200);
      }
      if(req.method==='GET'){
        if(!storedFiles.has(path))return reply({message:'Not found'},404);
        res.writeHead(200,{'Content-Type':'text/csv'});res.end(storedFiles.get(path));return;
      }
    }
    if(url.pathname.startsWith('/rest/v1/rpc/')){
      const name=url.pathname.split('/').at(-1);
      if(['consume_auth_limit','record_security_audit','log_event','log_page_view','prepare_guest_claim'].includes(name))return reply(name==='prepare_guest_claim'?randomUUID():null);
      if(!u)return reply({code:'42501',message:'Please log in.'},403);
      if(name==='admin_publish_question_bank'){
        if(!u.email.startsWith('admin'))return reply({code:'42501',message:'Administrator required'},403);
        const bank=state.banks.find(b=>b.id===body.p_bank_id),d=body.p_details;
        if(!bank)return reply({code:'P0001',message:'Bank not found'},404);
        if(bank.imported_test_id)return reply({testId:bank.imported_test_id,questionCount:bank.question_count});
        try{if(bank.exam_slug==='xat')validateOriginal(bank.parsed_sections,d);else validateUpcoming(bank.parsed_sections,d);}catch(e){return reply({code:'P0001',message:e.message},400);}
        if(papers.some(p=>p.slug===d.test_slug))return reply({code:'P0001',message:'Slug exists'},400);
        if(bank.exam_slug!=='xat'){
          const exam=exams.find(e=>e.slug===bank.exam_slug),testId=id(70000+upcomingBanks.findIndex(b=>b.id===bank.id));
          papers.push({id:testId,exam_id:exam.id,slug:d.test_slug,name:d.test_name,status:'live',kind:{full_length:'full',sectional_sprint:'sprint',daily_practice:'daily',pyq:'pyq'}[d.mock_type],difficulty:d.difficulty,total_questions:bank.question_count,duration_minutes:Number(d.duration_minutes),exam_year:Number(d.exam_year),sort_order:papers.length,practice:true});
          const slugs=[...new Set(bank.parsed_sections.map(q=>q.section_slug))];
          for(const [j,slug]of slugs.entries()){const rows=bank.parsed_sections.filter(q=>q.section_slug===slug);sections.push({id:id(80000+sections.length),test_id:testId,name:rows[0].section_name,slug,sort_order:j,question_count:rows.length,questions:rows.map((q,i)=>({...q,id:id(100000+upcomingBanks.findIndex(b=>b.id===bank.id)*1000+j*100+i),position:i+1}))});}
          exam.status='live';bank.status='imported';bank.imported_test_id=testId;return reply({testId,questionCount:bank.question_count});
        }
        const testId=id(3000+originalBanks.findIndex(b=>b.id===bank.id)),full=d.mock_type==='full_length',gkOnly=bank.parsed_sections.every(q=>q.section_slug==='general-knowledge');
        const p={id:testId,exam_id:exams[1].id,slug:d.test_slug,name:d.test_name,status:'live',kind:{full_length:'full',sectional_sprint:'sprint',daily_practice:'daily'}[d.mock_type],difficulty:d.difficulty,total_questions:bank.question_count,duration_minutes:d.duration_minutes,exam_year:2027,sort_order:papers.length,original:true,rules:{exam_slug:'xat',year:2027,part1_seconds:full?10200:gkOnly?0:d.duration_minutes*60,gk_seconds:full?600:gkOnly?d.duration_minutes*60:0,free_skips:full?12:500,skip_penalty:.1}};
        papers.push(p);
        const slugs=[...new Set(bank.parsed_sections.map(q=>q.section_slug))];
        for(const [j,slug]of slugs.entries()){const rows=bank.parsed_sections.filter(q=>q.section_slug===slug);sections.push({id:id(4000+sections.length),test_id:testId,name:rows[0].section_name,slug,sort_order:j,question_count:rows.length,questions:rows.map((q,i)=>({...q,id:id(10000+originalBanks.findIndex(b=>b.id===bank.id)*1000+j*30+i),position:i+1}))});}
        bank.status='imported';bank.imported_test_id=testId;return reply({testId,questionCount:bank.question_count});
      }
      if(name==='start_exam_attempt')return reply(start(u,body.p_test_id).id);
      if(name==='guest_trial_attempt'){const a=state.attempts.find(a=>a.user_id===u.id);return reply(a?{...a,test_slug:papers.find(p=>p.id===a.test_id).slug}:null);}
      if(name==='get_user_mock_ranks')return reply([]);
      if(name==='get_admin_dashboard')return u.email.startsWith('admin')?reply({stats:{totalUsers:2,activeUsers:1,guestUsers:0,bannedUsers:0},reported:[],mostGiven:[]}):reply({code:'42501',message:'Administrator required'},403);
      if(name==='get_admin_users')return reply({page:1,pageSize:20,total:0,users:[]});
      if(name==='get_security_alerts')return reply([]);
      if(name==='get_dashboard_overview'){const rows=state.attempts.filter(a=>a.user_id===u.id&&a.status==='submitted');return reply({completed:rows.length,best:rows.length?Math.max(...rows.map(a=>a.score)):null,correct:rows.reduce((s,a)=>s+a.correct_count,0),wrong:rows.reduce((s,a)=>s+a.wrong_count,0),total:rows.length*3,active:state.attempts.find(a=>a.user_id===u.id&&a.status==='in_progress')||null});}
      const a=state.attempts.find(a=>a.id===body.p_attempt_id&&a.user_id===u.id);
      if(['get_exam_content','get_attempt_clock','get_attempt_race','save_exam_progress','submit_exam_attempt','attempt_standing'].includes(name)&&!a)return reply({code:'P0001',message:'Attempt not found.'},404);
      if(name==='get_exam_content')return reply(content(a));
      if(name==='get_attempt_clock')return reply({serverNow:new Date().toISOString(),deadlineAt:a.deadline_at});
      if(name==='get_attempt_race'||name==='attempt_standing')return reply(null);
      if(name==='save_exam_progress'){if(!body.p_batch_id||!state.receipts.has(body.p_batch_id)){save(a,body.p_answers);if(body.p_batch_id)state.receipts.add(body.p_batch_id);}a.last_question_id=body.p_last_question_id;a.tab_switches=body.p_tab_switches;return reply({ok:true});}
      if(name==='submit_exam_attempt'){
        save(a,body.p_answers);a.status='submitted';a.submitted_at=new Date().toISOString();
        const p=papers.find(p=>p.id===a.test_id);
        if(p.practice){
          const questions=sections.filter(s=>s.test_id===p.id).flatMap(s=>s.questions);a.correct_count=0;a.wrong_count=0;a.unattempted_count=0;
          for(const q of questions){const selected=state.answers[a.id].find(row=>row.question_id===q.id)?.selected_index;if(selected===null||selected===undefined)a.unattempted_count++;else if(selected===q.correct_index)a.correct_count++;else a.wrong_count++;}
          a.score=a.correct_count*a.correct_mark+a.wrong_count*a.wrong_mark;
        }else if(p.original){
          const groups=sections.filter(s=>s.test_id===p.id);let mainCorrect=0,mainWrong=0,mainLeft=0,gkCorrect=0,gkWrong=0,gkLeft=0;
          for(const s of groups)for(const q of s.questions){const ans=state.answers[a.id].find(r=>r.question_id===q.id),selected=ans?.selected_index;const skipped=selected===null||selected===undefined,correct=selected===q.correct_index;if(s.slug==='general-knowledge'){if(skipped)gkLeft++;else if(correct)gkCorrect++;else gkWrong++;}else{if(skipped)mainLeft++;else if(correct)mainCorrect++;else mainWrong++;}}
          const maximum=mainCorrect+mainWrong+mainLeft,gkTotal=gkCorrect+gkWrong+gkLeft,penalty=Math.max(0,mainLeft-p.rules.free_skips)*.1;
          a.correct_count=mainCorrect+gkCorrect;a.wrong_count=mainWrong+gkWrong;a.unattempted_count=mainLeft+gkLeft;a.score=maximum?mainCorrect-mainWrong*.25-penalty:gkCorrect;
          a.score_breakdown={main_correct:mainCorrect,main_wrong:mainWrong,main_skipped:mainLeft,gk_score:gkCorrect,gk_total:gkTotal,skip_penalty:penalty,maximum:maximum||gkTotal};
        }else{const answered=state.answers[a.id].filter(r=>r.selected_index!==null);a.correct_count=answered.filter(r=>r.selected_index===0).length;a.wrong_count=answered.length-a.correct_count;a.unattempted_count=3-answered.length;a.score=a.correct_count-a.wrong_count*.25;}
        return reply({ok:true});
      }
      return reply({code:'PGRST202',message:'Unknown fixture RPC'},404);
    }
    if(url.pathname.startsWith('/rest/v1/')){
      const table=url.pathname.split('/').at(-1);
      if(table==='question_banks'&&req.method==='POST'){
        if(!u?.email.startsWith('admin'))return reply({message:'Administrator required'},403);
        if(state.banks.some(b=>b.id===body.id))return reply({code:'23505',message:'Duplicate bank ID'},409);
        state.banks.unshift({...body,created_at:new Date().toISOString(),archived_at:null,imported_test_id:null});state.uploadWrites++;return reply(null,201);
      }
      if(table==='question_banks'&&state.bankFailure)return reply({code:'XX000',message:'Synthetic provider failure'},503);
      let rows=table==='exams'?exams:table==='tests'?papers.map(p=>({...p,exams:{slug:exams.find(e=>e.id===p.exam_id).slug}})):table==='sections'?sections:table==='profiles'?(u?[{id:u.id,is_admin:u.email.startsWith('admin'),is_banned:false}]:[]):table==='attempts'?state.attempts.filter(a=>a.user_id===u?.id):table==='attempt_answers'?Object.entries(state.answers).flatMap(([attempt_id,rows])=>rows.map(r=>({...r,attempt_id}))):table==='question_banks'?(u?.email.startsWith('admin')?state.banks:[]):[];
      for(const [key,value]of url.searchParams){if(value.startsWith('eq.'))rows=rows.filter(r=>String(r[key])===value.slice(3));if(value.startsWith('in.('))rows=rows.filter(r=>value.slice(4,-1).split(',').includes(r[key]));}
      if(req.method==='PATCH'){for(const row of rows)Object.assign(row,body);return reply(null);}
      const order=(url.searchParams.get('order')||'').split(',').filter(Boolean).map(item=>item.split('.'));
      rows=[...rows].sort((a,b)=>{for(const [key,direction]of order){const compared=String(a[key]??'').localeCompare(String(b[key]??''));if(compared)return direction==='desc'?-compared:compared;}return 0;});
      const total=rows.length,offset=Number(url.searchParams.get('offset')||0),limit=Number(url.searchParams.get('limit')||1000);
      rows=rows.slice(offset,offset+limit);
      const single=(req.headers.accept||'').includes('application/vnd.pgrst.object');
      return reply(single?rows[0]??null:rows,200,{'Content-Range':`${offset}-${offset+Math.max(0,rows.length-1)}/${total}`});
    }
    return reply({message:'Unknown fixture path'},404);
  }catch(error){console.error('Fixture request failed',error.name);reply({message:'Fixture failure'},500);}
});
server.listen(54329,'127.0.0.1',()=>console.log('Isolated synthetic provider ready on loopback'));
