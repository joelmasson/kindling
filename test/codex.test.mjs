import assert from 'node:assert/strict';
import { appendFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createCodexPoller } from '../dist/adapters/codex.js';

const event = type => JSON.stringify({ type: 'event_msg', payload: { type } }) + '\n';

async function setup(t) {
  const directory = await mkdtemp(join(tmpdir(), 'kindling-codex-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const sessions = join(directory, 'sessions');
  const seen = [];
  const poll = createCodexPoller(sessions, activity => seen.push(activity));
  return { sessions, seen, poll };
}

test('discovers new nested sessions and waits for all active tasks', async t => {
  const { sessions, seen, poll } = await setup(t);
  await poll();
  assert.deepEqual(seen, []);

  const dated = join(sessions, '2026', '11', '30');
  await mkdir(dated, { recursive: true });
  const first = join(dated, 'first.jsonl');
  const second = join(dated, 'second.jsonl');
  await writeFile(first, event('task_started'));
  await poll();
  assert.equal(seen.at(-1), 'working');

  await writeFile(second, event('task_started'));
  await appendFile(first, event('task_complete'));
  await poll();
  assert.ok(seen.every(activity => activity === 'working'));

  await appendFile(second, event('turn_aborted'));
  await poll();
  assert.equal(seen.at(-1), 'idle');
});

test('ignores unrelated and malformed records and waits for an appended newline', async t => {
  const { sessions, seen, poll } = await setup(t);
  await mkdir(sessions);
  const path = join(sessions, 'session.jsonl');
  await writeFile(path, event('task_started'));
  await poll();
  assert.deepEqual(seen, ['working']);

  const complete = event('task_complete');
  await appendFile(path, '{bad json}\n' + event('user_message')
    + '{"type":"response_item","payload":{"type":"task_complete"}}\n'
    + complete.slice(0, -2));
  await poll();
  assert.deepEqual(seen, ['working']);

  await appendFile(path, complete.slice(-2, -1));
  await poll();
  assert.deepEqual(seen, ['working']);

  await appendFile(path, '\n');
  await poll();
  await poll();
  assert.deepEqual(seen, ['working', 'idle']);
});
