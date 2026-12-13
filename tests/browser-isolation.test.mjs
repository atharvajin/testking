import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assertNoEnvFiles,assertFixtureBuild} from '../scripts/test-isolation.mjs';
test('browser harness refuses deployment builds and dotenv credential files',()=>{
  assertNoEnvFiles(['package.json','.env.example']);
  for(const file of ['.env','.env.local','.env.production','.env.development.local'])assert.throws(()=>assertNoEnvFiles([file]),/sanitized checkout/);
  assertFixtureBuild({provider:'http://127.0.0.1:54329',buildId:'fixture'},'fixture');
  assert.throws(()=>assertFixtureBuild({provider:'https://live.supabase.co',buildId:'fixture'},'fixture'),/isolated test target/);
  assert.throws(()=>assertFixtureBuild({provider:'http://127.0.0.1:54329',buildId:'old'},'new'),/isolated test target/);
});
