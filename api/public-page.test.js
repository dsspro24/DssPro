import assert from 'node:assert/strict';
import test from 'node:test';
import handler from './public-page.js';

test('public page route returns its structured data in the initial HTML head', async () => {
  const originalFetch = globalThis.fetch;
  const shell = '<html><head><title>Home</title><script id="seo-structured-data" type="application/ld+json">{"@type":"FAQPage"}</script></head><body><div id="root"><main id="homepage-prerender"><h1>Landing page fallback</h1></main></div></body></html>';
  globalThis.fetch = async () => ({
    ok: true,
    text: async () => shell,
  });

  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
  };

  try {
    await handler({
      method: 'GET',
      url: '/api/public-page?path=%2Fkontaktai',
      query: { path: '/kontaktai' },
    }, response);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(response.statusCode, 200);
  assert.doesNotMatch(response.body, /Landing page fallback/);
  assert.match(response.body, /<div id="root"><\/div>/);
  assert.equal((response.body.match(/id="seo-structured-data"/g) ?? []).length, 1);
  assert.ok(response.body.indexOf('"@type":"ContactPage"') < response.body.indexOf('</head>'));
  assert.doesNotMatch(response.body, /FAQPage/);
  assert.equal(response.headers['Content-Type'], 'text/html; charset=utf-8');
});

test('VDI test page prerenders its headings, categories, guidance, and links', async () => {
  const originalFetch = globalThis.fetch;
  const shell = '<html><head><title>Home</title><script id="seo-structured-data" type="application/ld+json">{"@type":"FAQPage"}</script></head><body><div id="root"><main id="homepage-prerender"><h1>Landing page fallback</h1></main></div></body></html>';
  globalThis.fetch = async () => ({
    ok: true,
    text: async () => shell,
  });

  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
  };

  try {
    await handler({
      method: 'GET',
      url: '/api/public-page?path=%2Fvdi-testai',
      query: { path: '/vdi-testai' },
    }, response);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /<title>Nemokami VDI darbų saugos testai internetu \| DSS Pro<\/title>/);
  assert.match(response.body, /<h1[^>]*>Nemokami VDI darbų saugos testai internetu<\/h1>/);
  assert.match(response.body, /Pasirinkite pasiruošimo kryptį/);
  assert.match(response.body, /Darbdaviui atstovaujantis asmuo/);
  assert.match(response.body, /DSS specialistas – I, II ir III ekonominės veiklos rūšių grupės/);
  assert.equal((response.body.match(/Pasirinkti šią kryptį/g) ?? []).length, 2);
  assert.match(response.body, /Kaip vyksta pasiruošimas VDI egzaminui\?/);
  assert.match(response.body, /Mokymosi režimas ir egzamino simuliacija/);
  assert.match(response.body, /href="\/tinklarastis\/kaip-mokytis-vdi-testams-internetu"/);
  assert.doesNotMatch(response.body, /Darbų saugos testai ir parašai jūsų įmonei|Išbandyti DSS Pro nemokamai/);
  assert.doesNotMatch(response.body, /Landing page fallback/);
  assert.ok(response.body.includes('"@type":"CollectionPage"'));
  assert.equal(response.headers['Content-Type'], 'text/html; charset=utf-8');
});

test('ROI page sends its title and SEO metadata in the initial HTML', async () => {
  const originalFetch = globalThis.fetch;
  const shell = '<html><head><title>Home</title><script id="seo-structured-data" type="application/ld+json">{"@type":"FAQPage"}</script></head><body><div id="root"><main id="homepage-prerender"><h1>Landing page fallback</h1></main></div></body></html>';
  globalThis.fetch = async () => ({
    ok: true,
    text: async () => shell,
  });

  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
  };

  try {
    await handler({
      method: 'GET',
      url: '/api/public-page?path=%2Froi-skaiciuokle',
      query: { path: '/roi-skaiciuokle' },
    }, response);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /<title>DSS Pro ROI skaičiuoklė \| Įvertinkite galimą sutaupymą<\/title>/);
  assert.match(response.body, /<meta name="description" content="Apskaičiuokite, kiek laiko ir lėšų įmonė gali sutaupyti DSS dokumentus ir parašus tvarkydama su DSS Pro\.">/);
  assert.match(response.body, /<link rel="canonical" href="https:\/\/www\.dsspro\.lt\/roi-skaiciuokle">/);
  assert.match(response.body, /<meta property="og:title" content="DSS Pro ROI skaičiuoklė \| Įvertinkite galimą sutaupymą">/);
  assert.match(response.body, /<meta property="og:description" content="Apskaičiuokite, kiek laiko ir lėšų įmonė gali sutaupyti DSS dokumentus ir parašus tvarkydama su DSS Pro\.">/);
  assert.match(response.body, /<meta property="og:url" content="https:\/\/www\.dsspro\.lt\/roi-skaiciuokle">/);
  assert.match(response.body, /<meta property="og:image" content="https:\/\/www\.dsspro\.lt\/og-image\.png">/);
  assert.doesNotMatch(response.body, /Landing page fallback/);
});

test('employee training page prerenders its full server content and metadata', async () => {
  const originalFetch = globalThis.fetch;
  const shell = '<html><head><title>Home</title><script id="seo-structured-data" type="application/ld+json">{"@type":"FAQPage"}</script></head><body><div id="root"><main id="homepage-prerender"><h1>Landing page fallback</h1></main></div></body></html>';
  globalThis.fetch = async () => ({
    ok: true,
    text: async () => shell,
  });

  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
  };

  try {
    await handler({
      method: 'GET',
      url: '/api/public-page?path=%2Fdarbuotoju-instruktavimas',
      query: { path: '/darbuotoju-instruktavimas' },
    }, response);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /<title>Darbuotojų instruktavimas internetu \| DSS Pro<\/title>/);
  assert.match(response.body, /<meta name="description" content="Darbuotojų instruktavimas internetu: dokumentai priskiriami automatiškai, darbuotojas patvirtina telefone PIN kodu, vadovas mato, kas pasirašė\. Demo be registracijos\.">/);
  assert.match(response.body, /<link rel="canonical" href="https:\/\/www\.dsspro\.lt\/darbuotoju-instruktavimas">/);
  assert.match(response.body, /<h1[^>]*>Darbuotojų instruktavimas internetu<\/h1>/);
  assert.match(response.body, /href="\/kainos"[^>]*>Peržiūrėkite visas kainas/);
  assert.match(response.body, /href="\/tinklarastis\/elektroniniai-dss-zurnalai-pin-parasai-vdi-patikrinimas"/);
  assert.match(response.body, /href="\/tinklarastis\/kaip-perkelti-darbuotojus-i-elektronine-dss-sistema"/);
  assert.match(response.body, /Parengė Mindaugas, išlaikęs VDI egzaminą darbdaviui atstovaujančiam asmeniui\./);
  assert.match(response.body, /href="\/\?demo=1"[^>]*>Išbandyti demo be registracijos/);
  assert.doesNotMatch(response.body, /Landing page fallback|FAQPage/);
});

test('construction landing page prerenders its sales content and metadata', async () => {
  const originalFetch = globalThis.fetch;
  const shell = '<html><head><title>Home</title><script id="seo-structured-data" type="application/ld+json">{"@type":"FAQPage"}</script></head><body><div id="root"><main id="homepage-prerender"><h1>Landing page fallback</h1></main></div></body></html>';
  globalThis.fetch = async () => ({
    ok: true,
    text: async () => shell,
  });

  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
  };

  try {
    await handler({
      method: 'GET',
      url: '/api/public-page?path=%2Fdarbu-sauga-statybai',
      query: { path: '/darbu-sauga-statybai' },
    }, response);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /<title>Darbų saugos sistema statybos įmonėms \| DSS Pro<\/title>/);
  assert.match(response.body, /<meta name="description" content="Elektroniniai darbų saugos žurnalai ir darbuotojų instruktavimas statybos įmonėms\. Darbuotojų importas iš Excel, parašai PIN kodu telefone, fiksuota kaina nuo 29,99 €\/mėn\.">/);
  assert.match(response.body, /<link rel="canonical" href="https:\/\/www\.dsspro\.lt\/darbu-sauga-statybai">/);
  assert.match(response.body, /<meta property="og:title" content="Darbų saugos sistema statybos įmonėms \| DSS Pro">/);
  assert.match(response.body, /<meta property="og:description" content="Elektroniniai darbų saugos žurnalai ir darbuotojų instruktavimas statybos įmonėms\./);
  assert.match(response.body, /<meta property="og:url" content="https:\/\/www\.dsspro\.lt\/darbu-sauga-statybai">/);
  assert.match(response.body, /<meta property="og:image" content="https:\/\/www\.dsspro\.lt\/courses\/darbu-sauga-statybai\.webp">/);
  assert.match(response.body, /<img src="\/courses\/darbu-sauga-statybai\.webp" alt="Statybos darbuotojai su šalmais ir liemenėmis objekte, vienas pasirašo dokumentą telefone" width="1200" height="686"/);
  assert.match(response.body, /<h1[^>]*>Darbų saugos sistema statybos įmonėms<\/h1>/);
  assert.match(response.body, /href="\/\?demo=1"[^>]*>Išbandyti be registracijos/);
  assert.match(response.body, /href="\/kainos"[^>]*>Pasirinkti planą/);
  assert.match(response.body, /href="\/roi-skaiciuokle"/);
  assert.doesNotMatch(response.body, /Landing page fallback/);
});

test('pricing page prerenders prices, payment details, social image, and SEO metadata', async () => {
  const originalFetch = globalThis.fetch;
  const shell = '<html><head><title>Home</title><script id="seo-structured-data" type="application/ld+json">{"@type":"FAQPage"}</script></head><body><div id="root"><main id="homepage-prerender"><h1>Landing page fallback</h1></main></div></body></html>';
  globalThis.fetch = async () => ({
    ok: true,
    text: async () => shell,
  });

  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
  };

  try {
    await handler({
      method: 'GET',
      url: '/api/public-page?path=%2Fkainos',
      query: { path: '/kainos' },
    }, response);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /<title>Darbų saugos sistemos kaina \| DSS Pro<\/title>/);
  assert.match(response.body, /<meta name="description" content="DSS Pro kainos mažoms įmonėms: nuo 29,99 €\/mėn\. iki 20 darbuotojų, fiksuota mėnesinė kaina be mokesčio už kiekvieną parašą\. Demo be registracijos\.">/);
  assert.match(response.body, /<link rel="canonical" href="https:\/\/www\.dsspro\.lt\/kainos">/);
  assert.match(response.body, /<meta property="og:image" content="https:\/\/www\.dsspro\.lt\/dss-pro-kaina\.png">/);
  assert.match(response.body, /<meta name="twitter:image" content="https:\/\/www\.dsspro\.lt\/dss-pro-kaina\.png">/);
  assert.match(response.body, /<h1[^>]*>Darbų saugos sistemos kaina<\/h1>/);
  assert.match(response.body, /alt="DSS Pro kaina: iki 20 darbuotojų 29,99 €, iki 50 – 49,99 €, iki 75 – 59,99 €, iki 200 – 129,99 € per mėnesį"/);
  for (const price of ['29,99', '49,99', '59,99', '129,99']) assert.ok(response.body.includes(price));
  assert.match(response.body, /Moka tik įmonės vadovas, DSS specialistams ir darbuotojams sistema nemokama/);
  assert.match(response.body, /Sąskaitą apmokėkite per 5 dienas/);
  assert.match(response.body, /Bandomojo prenumeratos laikotarpio nėra/);
  assert.match(response.body, /2 mėnesius duomenys pasiekiami peržiūros režimu, galima atsisiųsti PDF/);
  assert.match(response.body, /href="\/\?demo=1"[^>]*>Išbandyti be registracijos/);
  assert.doesNotMatch(response.body, /Landing page fallback|FAQPage/);
});
