import assert from 'node:assert/strict';
import test from 'node:test';
import { META_PIXEL_ID, updateMetaPixelConsent } from './metaPixel.js';

test('Meta Pixel loads only after marketing consent and stops after it is revoked', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const scripts = [];
  const cookieWrites = [];
  const cookies = new Map([['_fbp', 'browser-id'], ['_fbc', 'click-id']]);

  globalThis.window = {};
  globalThis.document = {
    get cookie() {
      return [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
    },
    set cookie(value) {
      cookieWrites.push(value);
      const [pair] = value.split(';');
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator);
      if (value.includes('Max-Age=0')) cookies.delete(name);
      else cookies.set(name, pair.slice(separator + 1));
    },
    createElement(tagName) { return { tagName }; },
    head: { append(script) { scripts.push(script); } },
  };

  try {
    updateMetaPixelConsent(false);
    assert.equal(scripts.length, 0);

    updateMetaPixelConsent(true);
    assert.equal(scripts.length, 1);
    assert.equal(scripts[0].src, 'https://connect.facebook.net/en_US/fbevents.js');

    const queuedCalls = window.fbq.queue;
    assert.ok(queuedCalls.some((call) => call[0] === 'consent' && call[1] === 'grant'));
    assert.ok(queuedCalls.some((call) => call[0] === 'init' && call[1] === META_PIXEL_ID));
    assert.equal(queuedCalls.filter((call) => call[0] === 'track' && call[1] === 'PageView').length, 1);

    updateMetaPixelConsent(true);
    assert.equal(queuedCalls.filter((call) => call[0] === 'track' && call[1] === 'PageView').length, 1);

    cookies.set('_fbp', 'browser-id');
    cookies.set('_fbc', 'click-id');
    updateMetaPixelConsent(false);
    assert.ok(queuedCalls.some((call) => call[0] === 'consent' && call[1] === 'revoke'));
    assert.ok(cookieWrites.some((value) => value.startsWith('_fbp=; Max-Age=0')));
    assert.ok(cookieWrites.some((value) => value.startsWith('_fbc=; Max-Age=0')));
    assert.equal(cookies.has('_fbp'), false);
    assert.equal(cookies.has('_fbc'), false);

    updateMetaPixelConsent(true);
    assert.equal(scripts.length, 1);
    assert.equal(queuedCalls.filter((call) => call[0] === 'track' && call[1] === 'PageView').length, 2);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
