import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOverlayVisibility } from '../dist/visibility.js';

test('shows only while idle with VS Code or VS Code Insiders in the foreground', () => {
  const seen = [];
  const visibility = createOverlayVisibility(true, visible => seen.push(visible));

  visibility.setActivity('idle');
  visibility.setForegroundApplication('com.apple.finder');
  assert.deepEqual(seen, []);

  visibility.setForegroundApplication('com.microsoft.VSCode');
  visibility.setForegroundApplication('com.microsoft.VSCodeInsiders');
  assert.deepEqual(seen, [true]);

  visibility.setForegroundApplication('com.apple.finder');
  visibility.setForegroundApplication('com.microsoft.VSCodeInsiders');
  assert.deepEqual(seen, [true, false, true]);

  visibility.setForegroundApplication(null);
  assert.deepEqual(seen, [true, false, true, false]);
});

test('working and offline stay hidden through foreground changes', () => {
  const seen = [];
  const visibility = createOverlayVisibility(true, visible => seen.push(visible));

  visibility.setForegroundApplication('com.microsoft.VSCode');
  assert.deepEqual(seen, []);

  visibility.setActivity('idle');
  visibility.setActivity('working');
  visibility.setForegroundApplication('com.apple.finder');
  visibility.setForegroundApplication('com.microsoft.VSCodeInsiders');
  assert.deepEqual(seen, [true, false]);

  visibility.setActivity('idle');
  visibility.setActivity('offline');
  assert.deepEqual(seen, [true, false, true, false]);
});

test('retains activity-only visibility on other platforms', () => {
  const seen = [];
  const visibility = createOverlayVisibility(false, visible => seen.push(visible));
  visibility.setActivity('idle');
  visibility.setForegroundApplication(null);
  visibility.setActivity('offline');
  assert.deepEqual(seen, [true, false]);
});
