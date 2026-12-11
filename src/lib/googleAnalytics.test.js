import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeGoogleAnalyticsPageTracking, sanitizeAnalyticsUrl } from './googleAnalytics.js';

test('analytics URLs exclude sensitive query parameters and fragments', () => {
  assert.equal(
    sanitizeAnalyticsUrl(
      'https://dsspro.lt/auth/callback?code=secret&token_hash=secret&puslapis=2#private',
      'https://dsspro.lt',
    ),
    'https://dsspro.lt/auth/callback?puslapis=2',
  );
});

test('page views track the initial URL and SPA history changes once', () => {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const timeouts = new Map();
  const listeners = new Map();
  const events = [];
  let nextTimeoutId = 0;
  const location = {
    origin: 'https://dsspro.lt',
    href: 'https://dsspro.lt/',
  };
  const history = {
    pushState(_state, _title, url) {
      location.href = new URL(url, location.href).href;
    },
    replaceState(_state, _title, url) {
      location.href = new URL(url, location.href).href;
    },
  };
  const fakeWindow = {
    __dssProGa4MeasurementId: 'G-AB12345678',
    gtag: (...args) => events.push(args),
    location,
    history,
    setTimeout(callback) {
      const id = ++nextTimeoutId;
      timeouts.set(id, callback);
      return id;
    },
    clearTimeout(id) {
      timeouts.delete(id);
    },
    addEventListener(name, callback) {
      listeners.set(name, callback);
    },
    removeEventListener(name) {
      listeners.delete(name);
    },
  };
  globalThis.window = fakeWindow;
  globalThis.document = {
    title: 'DSS Pro',
    referrer: 'https://dsspro.lt/login?code=private',
  };

  const flushTimeouts = () => {
    const callbacks = [...timeouts.values()];
    timeouts.clear();
    callbacks.forEach((callback) => callback());
  };

  try {
    const cleanup = initializeGoogleAnalyticsPageTracking();
    flushTimeouts();
    assert.equal(events.length, 1);
    assert.equal(events[0][2].page_location, 'https://dsspro.lt/');
    assert.equal(events[0][2].page_referrer, 'https://dsspro.lt/login');

    history.pushState({}, '', '/tinklarastis?code=private&puslapis=2');
    flushTimeouts();
    assert.equal(events.length, 2);
    assert.equal(events[1][2].page_location, 'https://dsspro.lt/tinklarastis?puslapis=2');

    history.pushState({}, '', '/tinklarastis?code=private&puslapis=2#section');
    flushTimeouts();
    assert.equal(events.length, 2);
    cleanup();
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
