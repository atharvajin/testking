import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

function load(file,modules={},env={}){
 const {outputText}=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 const exports={};runInNewContext(outputText,{exports,require:name=>{if(!(name in modules))throw Error(name);return modules[name];},URL,process:{env},Buffer,performance,console});return exports;
}
const exam=load('../lib/exam.ts');
function authFixture({error=null,captcha=true,limit=null,admin=false,level='aal1',passwordError=null}={}){
 const calls=[];
 const deferred=[];
 let audits=0;
 const auth={};
 auth.mfa={getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level},error:null})};
 for(const method of ['signInWithPassword','signUp','resetPasswordForEmail','updateUser','signOut','signInWithOAuth'])auth[method]=async input=>{calls.push({method,input});return {error,data:{url:'https://auth.example.invalid/authorize',session:{access_token:'must-never-leak'},user:{id:'student'}}};};
 auth.getUser=async()=>{calls.push({method:'getUser'});return {data:{user:{id:'student'}}};};
 const api=load('../lib/auth-actions.ts',{
  '@/lib/security/password-screening':{screenPassword:async()=>passwordError},
  'next/server':{after:callback=>deferred.push(callback)},
  '@/lib/exam':exam,'@/lib/guest-claim':{completeGuestClaim:async()=>null},
  '@/lib/security/site-origin':{siteOrigin:async()=>'https://testking.com'},
  '@/lib/security/auth-limit':{authLimit:async()=>limit,recordSecurityEvent:async()=>{audits++;}},
  '@/lib/legal':{TERMS_VERSION:'2026-12-07'},
  '@/lib/captcha':{TURNSTILE_SITE_KEY:captcha?'public-site-key':''},
  '@/lib/supabase/server':{createClient:async()=>({auth,from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_admin:admin,is_banned:false},error:null})})})})})},
 },{NEXT_PUBLIC_TURNSTILE_SITE_KEY:captcha?'public-site-key':''});
 return {api,calls,deferred,audits:()=>audits};
}

test('successful login records its audit after the response instead of blocking navigation',async()=>{
 const fixture=authFixture();
 assert.equal((await fixture.api.passwordSignIn('student@example.invalid','password','/dashboard','captcha')).ok,true);
 assert.equal(fixture.audits(),0);
 assert.equal(fixture.deferred.length,1);
 await fixture.deferred[0]();
 assert.equal(fixture.audits(),1);
});

test('admin sign-in goes straight to MFA when required and keeps verified admin destinations',async()=>{
 for(const next of ['/dashboard','/admin','/admin/heatmaps']){
  const pending=authFixture({admin:true});
  assert.equal((await pending.api.passwordSignIn('admin@example.invalid','password',next,'captcha')).next,'/account/security');
  const verified=authFixture({admin:true,level:'aal2'});
  assert.equal((await verified.api.passwordSignIn('admin@example.invalid','password',next,'captcha')).next,next==='/dashboard'?'/admin':next);
 }
});

test('login endpoint rejects foreign requests and returns only the safe destination',async()=>{
 let calls=0;
 const {POST}=load('../app/api/auth/login/route.ts',{
  'next/server':{NextResponse:{json:(body,options)=>({body,...options})}},
  '@/lib/security/csp':load('../lib/security/csp.ts'),
  '@/lib/auth-actions':{passwordSignIn:async()=>{calls++;return {ok:true,next:'/dashboard'};}},
 });
 const request=origin=>({url:'https://testking.com/api/auth/login',headers:new Headers({'origin':origin,'sec-fetch-site':'same-origin'}),json:async()=>({email:'student@example.invalid',password:'password',captcha:'verified',next:'/dashboard'})});
 assert.equal((await POST(request('https://foreign.invalid'))).status,403);
 assert.equal(calls,0);
 const success=await POST(request('https://testking.com'));
 assert.equal(success.status,200); assert.equal(success.body.next,'/dashboard');
 assert.equal(success.headers['Cache-Control'],'private, no-store');
});

test('authentication requires verification and keeps session tokens on the server',async()=>{
 const {api,calls}=authFixture();
 assert.equal((await api.passwordSignIn('student@example.invalid','password','/dashboard','')).ok,false);assert.equal(calls.length,0);
 const result=await api.passwordSignIn('student@example.invalid','password','/dashboard','verified-token');
 assert.equal(result.ok,true);assert.equal(result.next,'/dashboard');assert.equal(calls[0].input.options.captchaToken,'verified-token');
 assert.doesNotMatch(JSON.stringify(result),/must-never-leak|access_token|session/);
 assert.equal(calls.filter(call=>call.method==='getUser').length,0,'password sign-in already returns the verified user');
 assert.equal(api.sendEmailCode,undefined);assert.equal(api.verifyEmailCode,undefined);
});

test('recovery replies do not reveal whether an email exists',async()=>{
 for(const method of ['sendPasswordRecovery']){
  const existing=authFixture(),missing=authFixture({error:{message:'User not found'}});
  const a=await existing.api[method]('student@example.invalid','captcha');
  const b=await missing.api[method]('student@example.invalid','captcha');
  assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(a.ok,true);
 }
 const blocked=authFixture({error:{message:'captcha verification failed'}});
 assert.equal((await blocked.api.sendPasswordRecovery('student@example.invalid','captcha')).ok,false);
});

test('password changes revoke all sessions and recovery redirects stay on the current trusted domain',async()=>{
 const {api,calls}=authFixture();
 assert.equal((await api.updateOwnPassword('new-password','different')).ok,false);assert.equal(calls.length,0);
 assert.equal((await api.updateOwnPassword('new-password','new-password')).ok,true);
 assert.equal(calls.at(-1).method,'signOut');assert.equal(calls.at(-1).input.scope,'global');
 await api.sendPasswordRecovery('student@example.invalid','captcha');
 assert.equal(calls.at(-1).input, 'student@example.invalid');
 await api.googleSignIn('https://attacker.example/');
 assert.equal(calls.at(-1).input.options.redirectTo,'https://testking.com/auth/callback?next=%2Fdashboard');
});

test('same-origin writes reject missing, malformed and cross-site origins',()=>{
 const {mutationIsSameOrigin:allowed,contentSecurityPolicy:csp}=load('../lib/security/csp.ts');
 const expected='https://testking.com/api/analytics/page-view';
 assert.equal(allowed('https://testking.com',expected,'same-origin'),true);
 for(const origin of [null,'null','https://testking.com.attacker.invalid','http://testking.com'])assert.equal(allowed(origin,expected,'same-origin'),false);
 assert.equal(allowed('https://testking.com',expected,'cross-site'),false);
 assert.match(csp('nonce-one','/admin'),/frame-ancestors 'none'/);
 assert.match(csp('nonce-two','/exams'),/'nonce-nonce-two'/);
 assert.doesNotMatch(csp('nonce-one','/'),/script-src[^;]*'unsafe-inline'/);
});

test('administrator API access requires a verified second factor',async()=>{
 for(const level of ['aal1','aal2']){
  const api=load('../lib/admin-access.ts',{'@/lib/supabase/server':{
   getUser:async()=>({data:{user:{id:'admin'},profile:{is_admin:true,is_banned:false}}}),
   createClient:async()=>({auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level},error:null})}},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_admin:true,is_banned:false},error:null})})})})}),
  }});
  assert.equal(await api.adminAccess(),level==='aal2'?null:403);
 }
});

test('student accounts cannot invoke authenticator setup actions',async()=>{
 let calls=0;
 const api=load('../lib/account-security-actions.ts',{
  '@/lib/exam':exam,'@/lib/guest-access':{isGuest:()=>false},
  '@/lib/supabase/server':{getUser:async()=>({data:{user:{id:'student'}}}),createClient:async()=>({
   from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_admin:false,is_banned:false}})})})}),
   auth:{mfa:{enroll:()=>{calls++;},listFactors:()=>{calls++;}}},
  }),getProfile:async()=>({data:{is_admin:false,is_banned:false}})},
 });
 await assert.rejects(api.enrollAuthenticator(),/administrators only/);
 await assert.rejects(api.accountSecurityState(),/administrators only/);
 assert.equal(calls,0);
});

test('signup requires recorded terms consent and per-address limits stop repeated attempts',async()=>{
 const {api,calls}=authFixture();
 assert.equal((await api.createAccount('Student','student@example.invalid','password123','captcha',false)).ok,false);
 assert.equal(calls.length,0);
 const ok=await api.createAccount('Student','student@example.invalid','password123','captcha',true);
 assert.equal(ok.ok,true);
 const signup=calls.find(call=>call.method==='signUp');
 assert.equal(signup.input.options.data.terms_version,'2026-12-07');
 const limited=authFixture({limit:'Too many attempts. Please wait a minute and try again.'});
 const result=await limited.api.passwordSignIn('student@example.invalid','password123','/dashboard','captcha');
 assert.equal(result.ok,false);
 assert.match(result.error,/Too many attempts/);
 assert.equal(limited.calls.length,0);
});


test('email delivery outages are not reported as successful recovery or signup',async()=>{
 for(const error of [{code:'email_address_not_authorized'},{status:429},{code:'unexpected_failure',message:'Error sending recovery email'}]){
  const {api}=authFixture({error});
  const recovery=await api.sendPasswordRecovery('student@example.invalid','captcha');
  assert.equal(recovery.ok,false);assert.match(recovery.error,/Email delivery is unavailable/);
  const signup=await api.createAccount('Student','student@example.invalid','password123','captcha',true);
  assert.equal(signup.ok,false);assert.match(signup.error,/Email delivery is unavailable/);
  assert.doesNotMatch(JSON.stringify(recovery),/student@example|smtp_pass|access_token/);
 }
});


test('breached-password screening blocks signup and password reset without changing normal login',async()=>{
 const blocked=authFixture({passwordError:'Choose a unique password.'});
 assert.equal((await blocked.api.createAccount('Student','student@example.invalid','password123','captcha',true)).ok,false);
 assert.ok(!blocked.calls.some(call=>call.method==='signUp'));
 assert.equal((await blocked.api.updateOwnPassword('password123','password123')).ok,false);
 assert.ok(!blocked.calls.some(call=>call.method==='updateUser'));
 assert.equal((await blocked.api.passwordSignIn('student@example.invalid','password123','/dashboard','captcha')).ok,true);
});
