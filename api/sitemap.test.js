import assert from 'node:assert/strict';
import { env } from 'node:process';
import test from 'node:test';
import sitemapHandler from './sitemap.js';

test('sitemap includes the ROI calculator page', async () => {
  const originalFetch = globalThis.fetch;
  const originalSupabaseUrl = env.SUPABASE_URL;
  const originalSupabaseKey = env.SUPABASE_ANON_KEY;
  env.SUPABASE_URL = 'https://example.supabase.co';
  env.SUPABASE_ANON_KEY = 'test-anon-key';
  globalThis.fetch = async (url) => ({
    ok: true,
    json: async () => [],
    text: async () => '',
    url: String(url),
  });

  const response = {
    headers: {},
    statusCode: 0,
    body: '',
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
    end() {
      return this;
    },
  };

  try {
    await sitemapHandler({ method: 'GET' }, response);
    assert.equal(response.statusCode, 200);
    assert.match(response.body, /<loc>https:\/\/www\.dsspro\.lt\/kainos<\/loc>/);
    assert.match(response.body, /<loc>https:\/\/www\.dsspro\.lt\/roi-skaiciuokle<\/loc>/);
    assert.match(response.body, /<loc>https:\/\/www\.dsspro\.lt\/darbu-sauga-statybai<\/loc>/);
    assert.match(response.body, /<loc>https:\/\/www\.dsspro\.lt\/darbuotoju-instruktavimas<\/loc>/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSupabaseUrl === undefined) delete env.SUPABASE_URL;
    else env.SUPABASE_URL = originalSupabaseUrl;
    if (originalSupabaseKey === undefined) delete env.SUPABASE_ANON_KEY;
    else env.SUPABASE_ANON_KEY = originalSupabaseKey;
  }
});
