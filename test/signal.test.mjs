import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
test('adapter sends only fixed lifecycle states',async()=>{
 const seen=[]; const server=createServer((req,res)=>{seen.push([req.method,req.url,req.headers['x-kindling-event']]);res.writeHead(204).end();});
 await new Promise(resolve=>server.listen(47831,'127.0.0.1',resolve));
 try {for(const state of ['working','idle','offline']) await run(process.execPath,['scripts/signal.mjs',state]); assert.deepEqual(seen,['working','idle','offline'].map(s=>['POST','/'+s,'1'])); await assert.rejects(run(process.execPath,['scripts/signal.mjs','invalid']));} finally {await new Promise(resolve=>server.close(resolve));}
});
