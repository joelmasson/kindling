import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
test('adapter sends only fixed lifecycle states',async()=>{
 const seen=[]; const server=createServer((req,res)=>{seen.push([req.method,req.url,req.headers['x-kindling-event'],req.headers['x-kindling-source']]);res.writeHead(204).end();});
 await new Promise(resolve=>server.listen(47831,'127.0.0.1',resolve));
 try {
  for(const state of ['working','idle','offline']) await run(process.execPath,['scripts/signal.mjs',state]);
  await run(process.execPath,['scripts/signal.mjs','working','copilot']);
  await assert.rejects(run(process.execPath,['scripts/signal.mjs','invalid']));
  await assert.rejects(run(process.execPath,['scripts/signal.mjs','idle','invalid']));
  assert.deepEqual(seen, [
   ...['working','idle','offline'].map(s=>['POST','/'+s,'1',undefined]),
   ['POST','/working','1','copilot'],
  ]);
 } finally {await new Promise(resolve=>server.close(resolve));}
});
