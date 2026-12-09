import assert from 'node:assert/strict';
import { exec } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

const run = promisify(exec);

test('Copilot hooks send activity with a minimal macOS GUI PATH', {
  skip: process.platform !== 'darwin'
    || !['/usr/local/bin/node', '/opt/homebrew/bin/node'].some(existsSync),
}, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'kindling-hooks-'));
  try {
    const preload = join(directory, 'fetch.cjs');
    const requests = join(directory, 'requests.jsonl');
    await writeFile(preload, `
      const { appendFileSync } = require('node:fs');
      const { EventEmitter } = require('node:events');
      const http = require('node:http');
      delete global.fetch;
      http.request = (url, options, callback) => {
        const request = new EventEmitter();
        request.setTimeout = () => request;
        request.end = () => {
          if (process.env.KINDLING_TEST_FAIL) {
            request.emit('error', new Error('test connection failure'));
            return;
          }
          appendFileSync(process.env.KINDLING_TEST_REQUESTS, JSON.stringify({
            url: String(url), method: options.method, source: options.headers['x-kindling-source']
          }) + '\\n');
          callback({ statusCode: 204, resume() {} });
        };
        return request;
      };
    `);
    const config = JSON.parse(await readFile('.github/hooks/kindling.json', 'utf8'));
    const env = {
      ...process.env,
      PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
      NODE_OPTIONS: `--require="${preload}"`,
      KINDLING_TEST_REQUESTS: requests,
    };
    for (const event of ['userPromptSubmitted', 'agentStop']) {
      const { stdout, stderr } = await run(config.hooks[event][0].command, { env });
      assert.equal(stdout, '{}');
      assert.equal(stderr, '');
    }
    const calls = (await readFile(requests, 'utf8')).trim().split('\n').map(JSON.parse);
    assert.deepEqual(calls, [
      { url: 'http://127.0.0.1:47831/working', method: 'POST', source: 'copilot' },
      { url: 'http://127.0.0.1:47831/idle', method: 'POST', source: 'copilot' },
    ]);
    await assert.rejects(
      run(config.hooks.userPromptSubmitted[0].command, { env: { ...env, KINDLING_TEST_FAIL: '1' } }),
      error => error.stderr.includes('Kindling unavailable: test connection failure'),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
