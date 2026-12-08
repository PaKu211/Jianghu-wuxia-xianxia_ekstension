import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

test('offline browser fixture builds with the package-pinned TypeScript dependency',()=>{
 const fixture=execFileSync(process.execPath,['scripts/build_inline_host_fixture.cjs'],{
  cwd:new URL('..',import.meta.url),
  encoding:'utf8',
  maxBuffer:20*1024*1024
 });
 assert.match(fixture,/const __files=/);
 assert.match(fixture,/window\.__JH_ENTRY=/);
});
