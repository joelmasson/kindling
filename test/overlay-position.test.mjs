import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overlayPosition } from '../dist/overlay-position.js';

const size = { width: 160, height: 120 };
const workArea = { x: 0, y: 34, width: 1710, height: 983 };

test('uses the lower-right of the live anchor and preserves the fixed fallback offsets', () => {
  const sidebar = { x: 1097, y: 102, width: 607, height: 877 };
  assert.deepEqual(overlayPosition(sidebar, workArea, size, 'sidebar'), { x: 1524, y: 739 });
  assert.deepEqual(overlayPosition(sidebar, workArea, size, 'window'), { x: 1524, y: 799 });
  assert.deepEqual(overlayPosition(workArea, workArea, size), { x: 1530, y: 837 });
});

test('keeps the overlay inside the matched display work area', () => {
  const secondary = { x: -1000, y: 50, width: 1000, height: 700 };
  const smallAnchor = { x: -1050, y: 0, width: 100, height: 100 };
  assert.deepEqual(overlayPosition(smallAnchor, secondary, size), { x: -1000, y: 50 });
  const oversizedAnchor = { x: -1000, y: 50, width: 1400, height: 900 };
  assert.deepEqual(overlayPosition(oversizedAnchor, secondary, size), { x: -160, y: 630 });
});

test('moves up and back down with the composer while the sidebar stays fixed', () => {
  const sidebar = { x: 1097, y: 102, width: 607, height: 877 };
  const position = composerTop => overlayPosition(sidebar, workArea, size, 'sidebar', composerTop);
  assert.deepEqual([878, 818, 878, undefined].map(position), [
    { x: 1524, y: 738 },
    { x: 1524, y: 678 },
    { x: 1524, y: 738 },
    { x: 1524, y: 739 },
  ]);
});
