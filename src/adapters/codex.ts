import type { Dirent } from 'node:fs';
import { open, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

type Activity = 'working' | 'idle';
type Session = { dev: number; ino: number; offset: number; size: number; activity?: Activity };

function readActivity(line: Buffer): Activity | undefined {
  try {
    const record = JSON.parse(line.toString('utf8'));
    if (record?.type !== 'event_msg') return;
    switch (record.payload?.type) {
      case 'task_started': return 'working';
      case 'task_complete':
      case 'turn_aborted': return 'idle';
    }
  } catch {
    // A malformed record does not affect activity.
  }
}

async function readSession(path: string, size: number, session: Session) {
  const file = await open(path, 'r');
  let sawActivity = false;
  try {
    const buffer = Buffer.alloc(64 * 1024);
    // Only commit offsets through a newline. Any unfinished record is
    // discarded from memory and read again after the file grows.
    let position = session.offset;
    let fragments: Buffer[] = [];
    while (position < size) {
      const { bytesRead } = await file.read(buffer, 0, Math.min(buffer.length, size - position), position);
      if (!bytesRead) break;
      const chunk = buffer.subarray(0, bytesRead);
      let start = 0;
      for (let end = chunk.indexOf(10); end !== -1; end = chunk.indexOf(10, start)) {
        const tail = chunk.subarray(start, end);
        const line = fragments.length ? Buffer.concat([...fragments, tail]) : tail;
        const activity = readActivity(line);
        if (activity) {
          session.activity = activity;
          sawActivity = true;
        }
        start = end + 1;
        session.offset = position + start;
        fragments = [];
      }
      if (start < bytesRead) fragments.push(Buffer.from(chunk.subarray(start)));
      position += bytesRead;
    }
  } finally {
    await file.close();
  }
  return sawActivity;
}

export function createCodexPoller(directory: string, onActivity: (activity: Activity) => void) {
  const sessions = new Map<string, Session>();
  let lastActivity: Activity | undefined;

  return async function poll() {
    let entries: Dirent[];
    try {
      entries = await readdir(directory, { recursive: true, withFileTypes: true });
    } catch (error) {
      // Codex may not have created its sessions directory yet.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return;
      entries = [];
    }

    const paths = new Set(entries
      .filter(entry => entry.isFile() && entry.name.endsWith('.jsonl'))
      .map(entry => join(entry.parentPath, entry.name)));
    for (const path of sessions.keys()) {
      if (!paths.has(path)) sessions.delete(path);
    }

    let sawActivity = false;
    for (const path of paths) {
      try {
        const { dev, ino, size } = await stat(path);
        let session = sessions.get(path);
        if (!session || session.dev !== dev || session.ino !== ino || size < session.size) {
          session = { dev, ino, offset: 0, size: 0 };
          sessions.set(path, session);
        }
        if (size !== session.size) {
          if (await readSession(path, size, session)) sawActivity = true;
          session.size = size;
        }
      } catch {
        // A file may disappear during the scan. Retry on the next poll.
      }
    }

    const states = [...sessions.values()];
    const activity = states.some(session => session.activity === 'working') ? 'working'
      : states.some(session => session.activity === 'idle') || lastActivity === 'working' ? 'idle'
      : undefined;
    if (activity && (sawActivity || activity !== lastActivity)) {
      lastActivity = activity;
      onActivity(activity);
    }
  };
}

export function watchCodexActivity(onActivity: (activity: Activity) => void) {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  const poll = createCodexPoller(join(homedir(), '.codex', 'sessions'), activity => {
    if (!stopped) onActivity(activity);
  });

  async function tick() {
    await poll();
    if (!stopped) timer = setTimeout(tick, 1000);
  }

  void tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
