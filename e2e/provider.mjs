import {readFileSync} from 'node:fs';
const xatSource=JSON.parse(readFileSync(new URL('./xat-source-fixture.json',import.meta.url),'utf8'));
// Synthetic provider contract fixture, deliberately outside the application.
// Auth/CAPTCHA are simulated here; SQL/RLS regressions run separately in PGlite.
// Bind only to loopback. Never accept a real Supabase URL or production keys.
import { createServer } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';
const id=n=>`99000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const exams=['snap','xat'].map((slug,i)=>({id:id(i+1),slug,name:slug.toUpperCase(),tagline:'Isolated browser fixture',status:'live',total_questions:3,duration_minutes:i?180:60,correct_mark:1,wrong_mark:-.25,sort_order:i}));
const papers=exams.map((exam,i)=>({id:id(i+101),exam_id:exam.id,slug:i?'xat-fixture':'snap-mock-1',name:exam.name+' browser mock',description:'Synthetic questions for automated testing',status:'live',kind:'full',difficulty:'medium',total_questions:3,duration_minutes:exam.duration_minutes,sort_order:i}));
const sections=exams.flatMap((exam,i)=>(i?['verbal-ability-logical-reasoning','decision-making','general-knowledge']:['ge']).map((slug,j)=>({id:id(201+i*10+j),test_id:papers[i].id,name:i?['Verbal Ability & Logical Reasoning','Decision Making','General Knowledge'][j]:'General English',slug,question_count:i?1:3,sort_order:j})));
let state;
function reset(){state={xatImages:false,attempts:[],answers:{},receipts:new Set(),bankFailure:false,banks:Array.from({length:55},(_,i)=>({id:id(1000+i),file_name:`Fixture bank ${String(i+1).padStart(3,'0')}.csv`,mime_type:'text/csv',size_bytes:100,status:'parsed',question_count:3,parse_error:null,created_at:new Date(Date.UTC(2026,0,1,0,0,-i)).toISOString(),imported_test_id:null,archived_at:null,mock_type:'full_length',difficulty:'medium',exam_slug:'snap'}))};}
reset();
const user=(email='student@example.invalid')=>({id:email.startsWith('admin')?id(12):email.startsWith('guest')?id(13):id(11),email,aud:'authenticated',role:'authenticated',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:email.startsWith('guest'),user_metadata:{full_name:email.startsWith('admin')?'Fixture Admin':email.startsWith('guest')?'Guest':'Fixture Student'},app_metadata:{provider:'email',providers:['email']},created_at:'2026-01-01T00:00:00Z',factors:email.startsWith('admin')?[{id:id(900),factor_type:'totp',status:'verified'}]:[]});
function token(u){const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');const body=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:u.id,email:u.email,user_metadata:u.user_metadata,is_anonymous:u.is_anonymous,role:'authenticated',aud:'authenticated',aal:u.email.startsWith('admin')?'aal2':'aal1',session_id:id(99),iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+86400});return body+'.'+createHmac('sha256','isolated-browser-fixture-not-a-production-key').update(body).digest('base64url');}
function principal(req){try{const raw=req.headers.authorization?.replace('Bearer ','');const parts=raw.split('.');const claims=JSON.parse(Buffer.from(parts[1],'base64url'));const signature=createHmac('sha256','isolated-browser-fixture-not-a-production-key').update(parts.slice(0,2).join('.')).digest('base64url');return signature===parts[2]&&claims.exp>Date.now()/1000?user(claims.email):null;}catch{return null;}}
function content(attempt){const p=papers.find(p=>p.id===attempt.test_id),xat=p.exam_id===exams[1].id;return {test_name:p.name,test_slug:p.slug,exam_name:xat?'XAT':'SNAP',server_now:new Date().toISOString(),...(xat?{exam_rules:{exam_slug:'xat',year:2027,part1_seconds:10200,gk_seconds:600,free_skips:12,skip_penalty:.1}}:{}),sections:sections.filter(s=>s.test_id===p.id).map((s,j)=>({...s,questions:Array.from({length:xat?1:3},(_,i)=>({id:id(300+(xat?10+j:i)),position:i+1,stem:xat&&state.xatImages&&j===0?xatSource.stem:`Fixture question ${xat?j+1:i+1}: choose Alpha.`,options:xat&&state.xatImages&&j===0?xatSource.options:xat?['Alpha','Beta','Gamma','Delta','Epsilon']:['Alpha','Beta','Gamma','Delta'],topic:'Fixture topic',difficulty:'medium',...(attempt.status==='submitted'?{correct_index:0,explanation:'Alpha is the synthetic correct answer.'}:{})}))}))};}
function start(u,testId){const now=new Date(),p=papers.find(p=>p.id===testId);const a={id:randomUUID(),user_id:u.id,test_id:testId,status:'in_progress',started_at:now.toISOString(),submitted_at:null,deadline_at:new Date(+now+p.duration_minutes*60000).toISOString(),submit_after:now.toISOString(),correct_mark:1,wrong_mark:-.25,total_questions:3,tab_switches:0,last_question_id:null,score:null,correct_count:null,wrong_count:null,unattempted_count:null,tests:{name:p.name,slug:p.slug}};state.attempts.unshift(a);state.answers[a.id]=[];return a;}
function save(a,rows){for(const row of rows||[]){const prev=state.answers[a.id].find(r=>r.question_id===row.question_id);if(prev)Object.assign(prev,{...row,time_ms:(prev.time_ms||0)+(row.time_ms||0)});else state.answers[a.id].push({...row});}}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1:54329');
  const reply=(data,status=200,headers={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store',...headers});res.end(data===undefined?'':JSON.stringify(data));};
  try{
    let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>1048576)return reply({},413);}
    const body=raw?JSON.parse(raw):{};
    if(url.pathname==='/health')return reply({ok:true});
    if(url.pathname==='/__fixture/xat-images'){state.xatImages=true;return reply({ok:true});}
    if(url.pathname==='/__fixture/reset'){reset();return reply({ok:true});}
    if(url.pathname==='/__fixture/state')return reply({...state,receipts:state.receipts.size});
    if(url.pathname==='/__fixture/bank-failure'){state.bankFailure=Boolean(body.enabled);return reply({ok:true});}
    if(url.pathname==='/__fixture/history'){const u=user();for(let i=0;i<45;i++){const a=start(u,papers[0].id);a.status='submitted';a.score=i%3;a.correct_count=i%3;a.wrong_count=0;a.unattempted_count=3-i%3;a.started_at=new Date(Date.UTC(2026,0,1,0,0,-i)).toISOString();}return reply({ok:true});}
    if(url.pathname==='/__fixture/part-two'){const a=state.attempts[0];a.deadline_at=new Date(Date.now()+599000).toISOString();a.started_at=new Date(Date.now()-10201000).toISOString();return reply({ok:true});}
    if(url.pathname.startsWith('/auth/v1/')){
      if(url.pathname.endsWith('/token')||url.pathname.endsWith('/signup')){if(body.password==='wrong')return reply({error:'invalid_grant',error_description:'Invalid credentials'},400);const u=user(body.email||'guest@example.invalid');return reply({access_token:token(u),refresh_token:randomUUID(),token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user:u});}
      if(url.pathname.endsWith('/user')){const u=principal(req);return u?reply(u):reply({message:'Invalid token'},401);}
      if(url.pathname.endsWith('/logout'))return reply({});
      return reply({message:'Unsupported fixture auth call'},400);
    }
    const u=principal(req);
    if(url.pathname.startsWith('/rest/v1/rpc/')){
      const name=url.pathname.split('/').at(-1);
      if(['consume_auth_limit','record_security_audit','log_event','log_page_view','prepare_guest_claim'].includes(name))return reply(name==='prepare_guest_claim'?randomUUID():null);
      if(!u)return reply({code:'42501',message:'Please log in.'},403);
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
      if(name==='submit_exam_attempt'){save(a,body.p_answers);a.status='submitted';a.submitted_at=new Date().toISOString();const answered=state.answers[a.id].filter(r=>r.selected_index!==null);a.correct_count=answered.filter(r=>r.selected_index===0).length;a.wrong_count=answered.length-a.correct_count;a.unattempted_count=3-answered.length;a.score=a.correct_count-a.wrong_count*.25;return reply({ok:true});}
      return reply({code:'PGRST202',message:'Unknown fixture RPC'},404);
    }
    if(url.pathname.startsWith('/rest/v1/')){
      const table=url.pathname.split('/').at(-1);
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
