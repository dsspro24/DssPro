import assert from 'node:assert/strict';
import { env } from 'node:process';
import test from 'node:test';
import handler from './blog.js';

const shell = '<html><head><title>Home</title><script id="seo-structured-data" type="application/ld+json">{"@type":"FAQPage"}</script></head><body><div id="root"><main id="homepage-prerender"><h1>Landing page fallback</h1></main></div></body></html>';

function createResponse(json) {
  return {
    ok: true,
    headers: {
      get(name) { return name === 'content-range' ? `0-${json.length - 1}/${json.length}` : null; },
    },
    json: async () => json,
    text: async () => '',
  };
}

function createHttpResponse() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
  };
}

async function renderBlogPage(request, article) {
  const originalFetch = globalThis.fetch;
  const originalUrl = env.SUPABASE_URL;
  const originalKey = env.SUPABASE_ANON_KEY;
  env.SUPABASE_URL = 'https://supabase.example';
  env.SUPABASE_ANON_KEY = 'test-key';
  globalThis.fetch = async (url) => {
    if (String(url) === 'https://www.dsspro.lt') return { ok: true, text: async () => shell };
    return createResponse(article ? [article] : []);
  };
  const response = createHttpResponse();

  try {
    await handler(request, response);
    return response;
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete env.SUPABASE_URL;
    else env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete env.SUPABASE_ANON_KEY;
    else env.SUPABASE_ANON_KEY = originalKey;
  }
}

test('blog article SSR includes visible article data and breadcrumbs in JSON-LD', async () => {
  const article = {
    id: 'post-id',
    title: 'Matomas straipsnio pavadinimas',
    slug: 'straipsnis',
    excerpt: 'Matoma straipsnio ištrauka.',
    category: 'Darbų sauga',
    content: '## DSS žurnalai internetu\n\nMatomas straipsnio turinys ir darbuotojų saugos žurnalų paieškos tekstas.\n\n## Dažniausiai užduodami klausimai\n\n## Kaip pildyti DSS žurnalus?\n\nAtsakymas matomas pradiniame HTML.',
    seo_title: 'Paieškos pavadinimas',
    seo_description: 'Paieškos aprašymas.',
    status: 'published',
    published_at: '2025-02-01T10:00:00.000Z',
    updated_at: '2025-03-01T10:00:00.000Z',
  };
  const response = await renderBlogPage({
    method: 'GET',
    url: '/api/blog?slug=straipsnis',
    query: { slug: 'straipsnis' },
  }, article);

  assert.equal(response.statusCode, 200);
  assert.doesNotMatch(response.body, /Landing page fallback/);
  assert.match(response.body, /<title>Paieškos pavadinimas<\/title>/);
  assert.match(response.body, /name="description" content="Paieškos aprašymas\."/);
  assert.match(response.body, /name="robots" content="index,follow,max-image-preview:large"/);
  assert.match(response.body, /rel="canonical" href="https:\/\/www\.dsspro\.lt\/tinklarastis\/straipsnis"/);
  assert.match(response.body, /<h1[^>]*>Matomas straipsnio pavadinimas<\/h1>/);
  assert.match(response.body, /<h2>DSS žurnalai internetu<\/h2>/);
  assert.match(response.body, /Matoma straipsnio ištrauka\./);
  assert.match(response.body, /Matomas straipsnio turinys ir darbuotojų saugos žurnalų paieškos tekstas\./);
  assert.match(response.body, /<h2>Kaip pildyti DSS žurnalus\?<\/h2>/);
  assert.match(response.body, /Atsakymas matomas pradiniame HTML\./);
  const match = response.body.match(/<script id="seo-structured-data" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match);
  const graph = JSON.parse(match[1])['@graph'];
  const schema = graph.find((item) => item['@type'] === 'BlogPosting');

  assert.equal(schema.description, article.excerpt);
  assert.equal(schema.datePublished, article.published_at);
  assert.equal(schema.dateModified, article.updated_at);
  assert.equal(schema.author['@id'], 'https://www.dsspro.lt/#organization');
  assert.equal(schema.publisher['@id'], 'https://www.dsspro.lt/#organization');
  assert.ok(graph.some((item) => item['@type'] === 'BreadcrumbList'));
  assert.doesNotMatch(match[1], /FAQPage/);
});

test('blog articles discussing prices link to the pricing page', async () => {
  const article = {
    id: 'price-post-id',
    title: 'Kiek kainuoja darbų saugos sistema?',
    slug: 'dss-sistemos-kaina',
    excerpt: 'Palyginame darbų saugos sistemos kainą.',
    category: 'Darbų sauga',
    content: 'Kaina priklauso nuo pasirinkto plano.',
    status: 'published',
    published_at: '2025-02-01T10:00:00.000Z',
    updated_at: '2025-03-01T10:00:00.000Z',
  };
  const response = await renderBlogPage({
    method: 'GET',
    url: '/api/blog?slug=dss-sistemos-kaina',
    query: { slug: 'dss-sistemos-kaina' },
  }, article);

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /href="\/kainos"[^>]*>Peržiūrėti DSS Pro planus ir kainas/);
});

test('article content links render as clear inline links without duplicating pricing navigation', async () => {
  const article = {
    id: 'price-cta-post-id',
    title: 'Kiek kainuoja darbų saugos sistema mažai įmonei?',
    slug: 'kiek-kainuoja-darbu-saugos-sistema',
    excerpt: 'Palyginame darbų saugos sistemos kainą.',
    category: 'Darbuotojų sauga',
    content: 'Pabandykite patys: DSS Pro [demo veikia be registracijos](/?demo=1), matysite vadovo ir darbuotojo vaizdą. Kainas rasite [kainų puslapyje](/kainos).',
    status: 'published',
    published_at: '2025-02-01T10:00:00.000Z',
    updated_at: '2025-03-01T10:00:00.000Z',
  };
  const response = await renderBlogPage({
    method: 'GET',
    url: '/api/blog?slug=kiek-kainuoja-darbu-saugos-sistema',
    query: { slug: article.slug },
  }, article);

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /href="\/\?demo=1" class="font-semibold text-emerald-800 underline/);
  assert.match(response.body, /href="\/kainos" class="font-semibold text-emerald-800 underline/);
  assert.doesNotMatch(response.body, /Peržiūrėti DSS Pro planus ir kainas/);
});
