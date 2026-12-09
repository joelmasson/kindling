import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOverlayVisibility } from '../dist/visibility.js';

test('hides the current sequence outside VS Code and restores it on return', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const seen = [];
  const visibility = createOverlayVisibility(true, scene => seen.push(scene));

  visibility.setActivity('idle');
  visibility.setForegroundApplication('com.apple.finder');
  assert.deepEqual(seen, []);

  visibility.setForegroundApplication('com.microsoft.VSCode');
  visibility.setForegroundApplication('com.microsoft.VSCodeInsiders');
  visibility.setActivity('working');
  visibility.setForegroundApplication('com.apple.finder');
  t.mock.timers.tick(1200);
  visibility.setForegroundApplication('com.microsoft.VSCodeInsiders');
  visibility.setActivity('offline');
  assert.deepEqual(seen, ['idle', 'typing', null, 'working', null]);
});

test('keeps the overlay visible when its own process briefly becomes foreground', () => {
  const seen = [];
  const visibility = createOverlayVisibility(true, scene => seen.push(scene));

  visibility.setActivity('idle');
  visibility.setForegroundApplication('com.microsoft.VSCode');
  visibility.setForegroundApplication('com.github.Electron', true);
  assert.deepEqual(seen, ['idle']);

  visibility.setForegroundApplication('com.github.Electron', false);
  assert.deepEqual(seen, ['idle', null]);
  visibility.setForegroundApplication('com.github.Electron', true);
  assert.deepEqual(seen, ['idle', null]);
});

test('plays startup, typing, working, completion and idle in order', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const seen = [];
  const visibility = createOverlayVisibility(false, scene => seen.push(scene));

  visibility.start();
  visibility.setActivity('idle');
  t.mock.timers.tick(1500);
  visibility.setActivity('working');
  t.mock.timers.tick(1200);
  visibility.setActivity('idle');
  t.mock.timers.tick(1800);
  t.mock.timers.tick(300000);
  assert.deepEqual(seen, ['startup', 'idle', 'typing', 'working', 'complete', 'idle']);

  visibility.setActivity('working');
  visibility.setActivity('offline');
  t.mock.timers.tick(300000);
  assert.deepEqual(seen.slice(-3), ['idle', 'typing', null]);
});

test('returns to idle after startup when no agent activity has arrived', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const seen = [];
  const visibility = createOverlayVisibility(true, scene => seen.push(scene));

  visibility.setForegroundApplication('com.microsoft.VSCode');
  visibility.start();
  t.mock.timers.tick(1500);
  assert.deepEqual(seen, ['startup', 'idle']);
});
