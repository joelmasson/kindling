import assert from 'node:assert/strict';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { watchEditorAnchor } from '../dist/platform/macos-geometry.js';

test('keeps the docked composer anchor through scrolling and follows actual input growth', {
  skip: process.platform === 'win32',
}, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'kindling-geometry-'));
  const helper = join(directory, 'helper');
  const window = { x: 0, y: 34, width: 1710, height: 982 };
  const sidebar = { x: 6, y: 102, width: 403, height: 876 };
  const composer = { x: 26, y: 878, width: 363, height: 40 };
  const snapshots = [
    { window, sidebar, composer },
    { window, sidebar, composer: { ...composer, y: 720, height: 198 } },
    {},
    { window, sidebar, composer: { ...composer, y: 650, height: 198 } },
    { window, sidebar },
    { window },
    { window, sidebar, composer },
    { window: { ...window, y: 54 } },
    { window, sidebar: { ...sidebar, x: 1301 }, composer: { ...composer, x: 1321 } },
    { window, sidebar: { ...sidebar, x: 1301 }, composer: { ...composer, x: 1321, y: 720, height: 198 } },
    { window },
    { window, editor: { x: 352, y: 69, width: 944, height: 694 }, sidebar: { ...sidebar, x: 1301 } },
    { window, editor: { x: 352, y: 69, width: 944, height: 694 }, workbenchComposer: { ...composer, x: 1321 } },
    { window, editor: { x: 352, y: 69, width: 844, height: 694 }, workbenchComposer: { ...composer, x: 1221 } },
    { window, agentsWindow: true, workbenchComposer: { ...composer, x: 650 } },
    { window, agentsWindow: true },
    { window },
  ];

  try {
    await writeFile(helper, "#!/bin/sh\ncat <<'SNAPSHOTS'\n" +
      snapshots.map(snapshot => JSON.stringify(snapshot)).join('\n') + '\nSNAPSHOTS\n');
    await chmod(helper, 0o700);

    const readings = await new Promise(resolve => {
      const positions = [];
      watchEditorAnchor(helper, (anchor, kind, top) => {
        if (!anchor) resolve(positions);
        else if (kind === 'right-sidebar') positions.push([kind, top, anchor]);
        else positions.push([kind, top]);
      });

    });

    assert.deepEqual(readings, [
      ['sidebar', 878],
      ['sidebar', 720],
      ['sidebar', 720],
      ['sidebar', 720],
      ['sidebar', 720],
      ['sidebar', 878],
      ['window', undefined],
      ...Array.from({ length: 3 }, () => [
        'right-sidebar', undefined, { x: 1301, y: 34, width: 403, height: 982 },
      ]),
      ['right-sidebar', undefined, { x: 1296, y: 34, width: 414, height: 982 }],
      ['right-sidebar', undefined, { x: 1296, y: 34, width: 414, height: 982 }],
      ['right-sidebar', undefined, { x: 1196, y: 34, width: 514, height: 982 }],
      ['agents-composer', undefined],
      ['agents-composer', undefined],
      ['window', undefined],
    ]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('keeps the Agents input anchor when its bounds temporarily disappear', {
  skip: process.platform === 'win32',
}, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'kindling-agents-geometry-'));
  const helper = join(directory, 'helper');
  const window = { x: 0, y: 25, width: 1200, height: 900 };
  const composer = { x: 300, y: 750, width: 600, height: 40 };
  const resized = { ...window, width: 1100 };
  const snapshots = [
    { window, agentsWindow: true, workbenchComposer: composer },
    { window, agentsWindow: true },
    { window, agentsWindow: true, workbenchComposer: { ...composer, y: 700 } },
    { window: resized, agentsWindow: true },
  ];

  try {
    await writeFile(helper, "#!/bin/sh\ncat <<'SNAPSHOTS'\n" +
      snapshots.map(snapshot => JSON.stringify(snapshot)).join('\n') + '\nSNAPSHOTS\n');
    await chmod(helper, 0o700);
    const readings = await new Promise(resolve => {
      const positions = [];
      watchEditorAnchor(helper, (anchor, kind) => {
        if (!anchor) resolve(positions);
        else positions.push([kind, anchor]);
      });
    });

    assert.deepEqual(readings, [
      ['agents-composer', composer],
      ['agents-composer', composer],
      ['agents-composer', { ...composer, y: 700 }],
      ['agents-window', resized],
    ]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
