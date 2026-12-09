import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

test('usage message stays open on mouse leave and closes on click', async () => {
  function element(bounds = {}) {
    const listeners = new Map();
    return {
      hidden: false,
      addEventListener(type, callback) { listeners.set(type, callback); },
      dispatch(type, event = {}) { listeners.get(type)?.(event); },
      getBoundingClientRect() { return bounds; },
      setAttribute() {},
      removeAttribute() {},
    };
  }
  const image = element();
  const trigger = element({ left: 19, right: 141, top: 160, bottom: 280 });
  const panel = element({ left: 5, right: 155, top: 20, bottom: 148 });
  const close = element();
  const body = element();
  const document = element();
  const calls = [];
  panel.hidden = true;
  panel.querySelector = () => close;
  document.body = body;
  document.querySelector = selector => ({
    '.llama img': image,
    '.llama': trigger,
    '#usage-panel': panel,
  })[selector];
  const kindling = {
    onScene() {},
    setInteractive(value) { calls.push(['interactive', value]); },
    setUsageOpen(value) { calls.push(['open', value]); },
  };
  runInNewContext(await readFile(new URL('../src/overlay.js', import.meta.url), 'utf8'), {
    document,
    window: { kindling },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  });

  trigger.dispatch('click');
  body.dispatch('mouseleave');
  assert.equal(panel.hidden, false);
  assert.deepEqual(calls, [['open', true], ['interactive', false]]);

  document.dispatch('mousemove', { clientX: 50, clientY: 50 });
  assert.deepEqual(calls.at(-1), ['interactive', true]);
  close.dispatch('click');
  assert.equal(panel.hidden, true);
  assert.deepEqual(calls.at(-1), ['open', false]);

  trigger.dispatch('click');
  trigger.dispatch('click');
  assert.equal(panel.hidden, true);
});
