import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createServerClient} from '@supabase/ssr';

test('isolated provider matches real SSR SDK login, verified claims, cookies and range counts',async()=>{
 const processFixture=spawn(process.execPath,[fileURLToPath(new URL('../e2e/provider.mjs',import.meta.url))],{env:{PATH:process.env.PATH},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Fixture readiness timeout')),15000);processFixture.stdout.once('data',()=>{clearTimeout(timer);resolve();});processFixture.once('error',()=>{clearTimeout(timer);reject(Error('Fixture startup failed'));});processFixture.once('exit',()=>{clearTimeout(timer);reject(Error('Fixture exited before readiness'));});});
  const jar=new Map();
  const client=()=>createServerClient('http://127.0.0.1:54329','browser-test-public-key',{cookieOptions:{httpOnly:true,secure:true,sameSite:'lax',path:'/'},cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>jar.set(name,value))}});
  const auth=client();const login=await auth.auth.signInWithPassword({email:'student@example.invalid',password:'fixture-password-123'});assert.equal(login.error,null);
  const restored=client();const claims=await restored.auth.getClaims();assert.equal(claims.error,null);assert.equal(claims.data.claims.sub,login.data.user.id);
  const profile=await restored.from('profiles').select('is_admin,is_banned').eq('id',login.data.user.id).maybeSingle();assert.equal(profile.error,null);assert.equal(profile.data.is_admin,false);
  await fetch('http://127.0.0.1:54329/__fixture/history',{method:'POST'});
  const rows=await restored.from('attempts').select('id',{count:'exact'}).eq('user_id',login.data.user.id).order('started_at',{ascending:false}).range(20,39);assert.equal(rows.error,null);assert.equal(rows.count,45);assert.equal(rows.data.length,20);
  const summary=await restored.rpc('get_dashboard_overview');assert.equal(summary.error,null);assert.equal(summary.data.completed,45);
 }finally{processFixture.kill('SIGTERM');await new Promise(resolve=>{if(processFixture.exitCode!==null)return resolve();processFixture.once('exit',resolve);});}
});
