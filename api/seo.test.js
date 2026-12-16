import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  buildBreadcrumbList,
  buildSiteStructuredData,
  injectSeoMetadata,
  replaceRootContent,
  serializeJsonLd,
} from './seo.js';
import { SUBSCRIPTION_PLANS } from '../src/lib/subscriptionPricing.js';

function assertSoftwareApplicationPricing(software) {
  assert.equal(software.offers['@type'], 'AggregateOffer');
  assert.equal(software.offers.priceCurrency, 'EUR');
  assert.equal(software.offers.offerCount, SUBSCRIPTION_PLANS.length);
  assert.equal(software.offers.lowPrice, Math.min(...SUBSCRIPTION_PLANS.map((plan) => plan.amount_cents)) / 100);
  assert.equal(software.offers.highPrice, Math.max(...SUBSCRIPTION_PLANS.map((plan) => plan.amount_cents)) / 100);
  assert.deepEqual(software.offers.offers.map((offer) => ({
    name: offer.name,
    price: offer.price,
    priceCurrency: offer.priceCurrency,
    unitCode: offer.priceSpecification.unitCode,
  })), SUBSCRIPTION_PLANS.map((plan) => ({
    name: plan.name,
    price: plan.amount_cents / 100,
    priceCurrency: 'EUR',
    unitCode: 'MON',
  })));
}

test('homepage has crawlable semantic content in the initial HTML', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

  assert.match(html, /<div id="root">[\s\S]*?<h1[^>]*>Elektroniniai darbų saugos žurnalai ir darbuotojų instruktavimas internetu<\/h1>/);
  assert.match(html, /<h2>DSS Pro galimybės: žurnalai, instruktavimai ir dokumentai<\/h2>/);
  assert.match(html, /<strong>Terminų ir priminimų kontrolė:<\/strong>/);
  assert.match(html, /href="\/tinklarastis\/elektroniniai-dss-zurnalai-pin-parasai-vdi-patikrinimas"/);
  assert.match(html, /href="\/darbu-sauga-statybai">darbų saugos sistema statybos įmonėms<\/a>/);
  assert.match(html, /<h2>Dažniausiai užduodami klausimai apie DSS Pro<\/h2>/);
  assert.match(html, /<a href="\/apie-mus">Apie DSS Pro<\/a>/);
});

test('homepage shows a loading indicator instead of flashing prerender markup', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

  assert.match(html, /#homepage-prerender\s*\{\s*display:\s*none;\s*\}/);
  assert.match(html, /<div id="app-loading" role="status" aria-live="polite">/);
  assert.match(html, /<noscript>\s*<style>[\s\S]*?#homepage-prerender\s*\{\s*display:\s*block;\s*\}/);
});

test('homepage links to Gmail compose without exposing an obfuscated mailto URL', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const body = html.slice(html.indexOf('<body>'))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]*>/g, '');

  assert.doesNotMatch(body, /dsspro@inbox\.lt/i);
  assert.match(html, /<a href="https:\/\/mail\.google\.com\/mail\/\?view=cm&amp;fs=1&amp;to=dsspro%40inbox\.lt">Parašykite mums el\. paštu<\/a>/);
  assert.doesNotMatch(html, /\/cdn-cgi\/l\/email-protection/);
});

test('custom 404 page is in Lithuanian and provides useful navigation', () => {
  const html = readFileSync(new URL('../public/404.html', import.meta.url), 'utf8');

  assert.match(html, /<html lang="lt">/);
  assert.match(html, /<title>Puslapis nerastas \(404\) \| DSS Pro<\/title>/);
  assert.match(html, /<h1>Puslapis nerastas<\/h1>/);
  assert.match(html, /href="\/">Į pradžią<\/a>/);
  assert.match(html, /href="\/kontaktai">Kontaktai<\/a>/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
});

test('homepage JSON-LD remains valid and exposes the organization contact details', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const match = html.match(/<script id="seo-structured-data" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match);

  const data = JSON.parse(match[1]);
  const organization = data['@graph'].find((item) => item['@type'] === 'Organization');
  assert.equal(organization.email, 'dsspro@inbox.lt');
  assert.equal(organization.contactPoint.email, organization.email);
  assert.ok(organization.sameAs.includes('https://www.facebook.com/dsspro.lt'));

  const software = data['@graph'].find((item) => item['@type'] === 'SoftwareApplication');
  assert.equal(software['@id'], 'https://www.dsspro.lt/#software');
  assert.equal(software.inLanguage, 'lt-LT');
  assert.equal(software.operatingSystem, 'Web');
  assert.ok(software.featureList.some((feature) => feature.includes('14 dienų iki medicininio pažymėjimo')));
  assert.ok(!software.featureList.some((feature) => feature.includes('automatiniai priminimai apie instruktavimų')));
  assertSoftwareApplicationPricing(software);
});

test('server-rendered site schema exposes the same accurate software and plan data', () => {
  const software = buildSiteStructuredData()['@graph'].find((item) => item['@type'] === 'SoftwareApplication');

  assert.equal(software.alternateName, 'Elektroniniai darbų saugos žurnalai internetu');
  assert.ok(software.featureList.some((feature) => feature.includes('periodinių instruktavimų terminų stebėjimas')));
  assertSoftwareApplicationPricing(software);
});

test('replaces nested prerendered root content for server-rendered routes', () => {
  const shell = '<body><div id="root"><main><section><h1>Homepage fallback</h1><div>Nested</div></section></main></div><script type="module"></script></body>';
  const html = replaceRootContent(shell, '<article><h1>Article</h1></article>');

  assert.match(html, /<div id="root"><article><h1>Article<\/h1><\/article><\/div>/);
  assert.doesNotMatch(html, /Homepage fallback|Nested/);
});

test('JSON-LD omits empty properties and safely escapes script-breaking content', () => {
  const output = serializeJsonLd(buildSiteStructuredData({
    '@type': 'WebPage',
    name: '</script><script>alert("x")</script>',
    description: null,
    nested: { missing: undefined, present: 'yes' },
    items: [null, 'visible'],
  }));
  const parsed = JSON.parse(output);
  const page = parsed['@graph'].at(-1);

  assert.equal(page.name, '</script><script>alert("x")</script>');
  assert.equal('description' in page, false);
  assert.deepEqual(page.nested, { present: 'yes' });
  assert.deepEqual(page.items, ['visible']);
  assert.equal(output.includes('</script>'), false);
});

test('breadcrumbs have ordered, one-based list positions', () => {
  assert.deepEqual(buildBreadcrumbList([
    { name: 'Pradžia', url: 'https://www.dsspro.lt/' },
    { name: 'Tinklaraštis', url: 'https://www.dsspro.lt/tinklarastis' },
  ]), {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Pradžia', item: 'https://www.dsspro.lt/' },
      { '@type': 'ListItem', position: 2, name: 'Tinklaraštis', item: 'https://www.dsspro.lt/tinklarastis' },
    ],
  });
});

test('SEO metadata replaces homepage metadata and its schema for an inner page', () => {
  const shell = '<html><head><title>Home</title><meta name="description" content="Home"><link rel="canonical" href="https://www.dsspro.lt/"><script id="seo-structured-data" type="application/ld+json">{"@type":"FAQPage"}</script></head><body><div id="root"></div></body></html>';
  const html = injectSeoMetadata(shell, {
    title: 'Apie DSS Pro & daugiau',
    description: 'Aprašymas <saugiai>',
    canonical: '/apie-mus',
    structuredData: { '@type': 'AboutPage', name: 'Apie DSS Pro' },
  });

  assert.match(html, /<title>Apie DSS Pro &amp; daugiau<\/title>/);
  assert.match(html, /name="description" content="Aprašymas &lt;saugiai&gt;"/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.dsspro\.lt\/apie-mus"/);
  assert.equal((html.match(/id="seo-structured-data"/g) ?? []).length, 1);
  assert.match(html, /"@type":"AboutPage"/);
  assert.doesNotMatch(html, /FAQPage/);
});
