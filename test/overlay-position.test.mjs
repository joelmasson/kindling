import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overlayPosition, overlayWindowBounds } from '../dist/overlay-position.js';

const size = { width: 160, height: 120 };
const workArea = { x: 0, y: 34, width: 1710, height: 983 };

test('reserves panel space without shifting the llama, including near the top edge', () => {
  const position = { x: 300, y: 400 };
  const bounds = overlayWindowBounds(position, workArea, size, 160);
  assert.deepEqual(bounds, { x: 300, y: 240, width: 160, height: 280 });
  assert.equal(bounds.y + bounds.height - size.height, position.y);

  const nearTop = { x: 300, y: 60 };
  const nearTopBounds = overlayWindowBounds(nearTop, workArea, size, 160);
  assert.deepEqual(nearTopBounds, { x: 300, y: 34, width: 160, height: 146 });
  assert.equal(nearTopBounds.y + nearTopBounds.height - size.height, nearTop.y);
});

test('uses the sidebar offset or the estimated right sidebar divider when chat bounds are missing', () => {
  const sidebar = { x: 1097, y: 102, width: 607, height: 877 };
  assert.deepEqual(overlayPosition(sidebar, workArea, size, 'sidebar'), { x: 1524, y: 739 });
  const window = { ...workArea, height: 982 };
  const fallback = overlayPosition(window, workArea, size, 'window');
  assert.deepEqual(fallback, { x: 1132, y: 876 });
  assert.ok(fallback.x + size.width <= 1301);
  assert.deepEqual(overlayPosition(workArea, workArea, size), { x: 1530, y: 837 });
});

test('keeps the overlay inside the matched display work area', () => {
  const secondary = { x: -1000, y: 50, width: 1000, height: 700 };
  const smallAnchor = { x: -1050, y: 0, width: 100, height: 100 };
  assert.deepEqual(overlayPosition(smallAnchor, secondary, size), { x: -1000, y: 50 });
  const oversizedAnchor = { x: -1000, y: 50, width: 1400, height: 900 };
  assert.deepEqual(overlayPosition(oversizedAnchor, secondary, size), { x: -160, y: 630 });
});

test('follows the top edge of the sidebar composer as it grows and shrinks', () => {
  const sidebar = { x: 1097, y: 102, width: 607, height: 877 };
  const position = composerTop => overlayPosition(sidebar, workArea, size, 'sidebar', composerTop);
  assert.deepEqual([878, 818, 878].map(position), [
    { x: 1524, y: 738 },
    { x: 1524, y: 678 },
    { x: 1524, y: 738 },
  ]);
});

test('positions the overlay above the workbench composer when it is the available anchor', () => {
  const composer = { x: 1124, y: 878, width: 560, height: 40 };
  assert.deepEqual(overlayPosition(composer, workArea, size, 'workbench-composer'), { x: 1504, y: 738 });
});

test('places the Agents llama close to the input upper-right corner', () => {
  const composer = { x: 1124, y: 878, width: 560, height: 40 };
  const position = overlayPosition(composer, { ...workArea, width: 2000 }, size, 'agents-composer');
  assert.deepEqual(position, { x: 1604, y: 754 });
  assert.equal(position.x + size.width / 2, composer.x + composer.width);
  assert.equal(position.y + size.height, composer.y - 4);
});

test('aligns to the window bottom just outside a right sidebar', () => {
  const anchor = { x: 1301, y: 34, width: 403, height: 982 };
  const position = (bounds, composerTop) => overlayPosition(bounds, workArea, size, 'right-sidebar', composerTop);
  assert.deepEqual(position(anchor, 878), { x: 1133, y: 876 });
  assert.deepEqual(position(anchor, 720), { x: 1133, y: 876 });
  assert.deepEqual(position({ ...anchor, x: 1201, height: 900 }), { x: 1033, y: 794 });
});
