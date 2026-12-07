import { SUBSCRIPTION_PLANS } from '../src/lib/subscriptionPricing.js';

export const SITE_URL = 'https://www.dsspro.lt';

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const MONTHLY_PLAN_OFFERS = SUBSCRIPTION_PLANS.map((plan) => ({
  '@type': 'Offer',
  name: plan.name,
  url: `${SITE_URL}/#kainos`,
  price: plan.amount_cents / 100,
  priceCurrency: 'EUR',
  priceSpecification: {
    '@type': 'UnitPriceSpecification',
    price: plan.amount_cents / 100,
    priceCurrency: 'EUR',
    unitCode: 'MON',
    unitText: 'per month',
  },
}));

const siteEntities = [
  {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: 'DSS Pro',
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/favicon.svg`,
    email: 'dsspro@inbox.lt',
    description: 'Darbuotojų saugos ir sveikatos procesų valdymo sistema įmonėms.',
    sameAs: [
      'https://www.linkedin.com/company/dsspro',
      'https://www.facebook.com/dsspro.lt',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'dsspro@inbox.lt',
      contactType: 'customer support',
      availableLanguage: 'lt',
    },
  },
  {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: 'DSS Pro',
    inLanguage: 'lt-LT',
    publisher: { '@id': ORGANIZATION_ID },
  },
  {
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/#software`,
    name: 'DSS Pro',
    alternateName: 'Elektroniniai darbų saugos žurnalai internetu',
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Occupational Health and Safety Management Software',
    operatingSystem: 'Web',
    inLanguage: 'lt-LT',
    description: 'DSS Pro – internetinė sistema įmonėms, skirta tvarkyti elektroninius darbuotojų saugos ir sveikatos žurnalus, organizuoti instruktavimus, rinkti PIN patvirtinimus ir stebėti dokumentų bei terminų būsenas.',
    featureList: [
      'Elektroniniai instruktavimų žurnalai, darbuotojų PIN patvirtinimai ir pasirašymo būsenų stebėjimas',
      'Instrukcijų, mokymų medžiagos ir žinių patikrinimų priskyrimas darbuotojams',
      'AAP išdavimo apskaita, darbo drabužių ir avalynės dydžiai bei išduotų priemonių terminai',
      'Užduočių ir dokumentų būsenų stebėjimas bei dokumentų atsisiuntimas PDF formatu',
      'Sistemos pranešimas likus 14 dienų iki medicininio pažymėjimo galiojimo pabaigos ir periodinių instruktavimų terminų stebėjimas',
    ],
    url: `${SITE_URL}/`,
    publisher: { '@id': ORGANIZATION_ID },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'EUR',
      lowPrice: Math.min(...SUBSCRIPTION_PLANS.map((plan) => plan.amount_cents)) / 100,
      highPrice: Math.max(...SUBSCRIPTION_PLANS.map((plan) => plan.amount_cents)) / 100,
      offerCount: MONTHLY_PLAN_OFFERS.length,
      offers: MONTHLY_PLAN_OFFERS,
    },
  },
];

function omitNullish(value) {
  if (Array.isArray(value)) return value.map(omitNullish).filter((item) => item !== null && item !== undefined);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([, item]) => item !== null && item !== undefined)
    .map(([key, item]) => [key, omitNullish(item)]));
}

export function buildSiteStructuredData(pageSchemas = []) {
  const additions = Array.isArray(pageSchemas) ? pageSchemas : [pageSchemas];
  return omitNullish({
    '@context': 'https://schema.org',
    '@graph': [...siteEntities, ...additions],
  });
}

export function buildBreadcrumbList(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, url }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: url,
    })),
  };
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function serializeJsonLd(value) {
  return JSON.stringify(value)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}

export function replaceRootContent(html, content) {
  const rootOpen = /<div\b(?=[^>]*\bid=["']root["'])[^>]*>/i.exec(html);
  if (!rootOpen) throw new Error('HTML shell does not contain a root element.');

  const divTags = /<\/?div\b[^>]*>/gi;
  divTags.lastIndex = rootOpen.index + rootOpen[0].length;
  let depth = 1;
  let rootClose;
  let match;
  while ((match = divTags.exec(html))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (depth === 0) {
      rootClose = match.index;
      break;
    }
  }
  if (rootClose === undefined) throw new Error('HTML shell root element is not closed.');

  return `${html.slice(0, rootOpen.index)}${rootOpen[0]}${content}${html.slice(rootClose)}`;
}

export function injectSeoMetadata(html, page) {
  const image = page.image ?? `${SITE_URL}/og-image.png`;
  const metadata = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}">`,
    `<meta name="robots" content="${escapeHtml(page.robots ?? 'index,follow,max-image-preview:large')}">`,
    '<meta property="og:locale" content="lt_LT">',
    '<meta property="og:site_name" content="DSS Pro">',
    `<meta property="og:type" content="${escapeHtml(page.type ?? 'website')}">`,
    `<meta property="og:title" content="${escapeHtml(page.title)}">`,
    `<meta property="og:description" content="${escapeHtml(page.description)}">`,
    `<meta property="og:url" content="${escapeHtml(`${SITE_URL}${page.canonical}`)}">`,
    `<meta property="og:image" content="${escapeHtml(image)}">`,
    `<meta property="og:image:alt" content="${escapeHtml(page.title)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escapeHtml(page.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(image)}">`,
    `<link rel="canonical" href="${escapeHtml(`${SITE_URL}${page.canonical}`)}">`,
    `<script id="seo-structured-data" type="application/ld+json">${serializeJsonLd(buildSiteStructuredData(page.structuredData))}</script>`,
  ].join('\n    ');

  let result = html.replace(/<title>[\s\S]*?<\/title>/i, '');
  const existingTags = [
    'meta\\s+name=["\']description["\']',
    'meta\\s+name=["\']robots["\']',
    'meta\\s+name=["\']twitter:card["\']',
    'meta\\s+name=["\']twitter:title["\']',
    'meta\\s+name=["\']twitter:description["\']',
    'meta\\s+name=["\']twitter:image["\']',
    'meta\\s+property=["\']og:locale["\']',
    'meta\\s+property=["\']og:site_name["\']',
    'meta\\s+property=["\']og:type["\']',
    'meta\\s+property=["\']og:title["\']',
    'meta\\s+property=["\']og:description["\']',
    'meta\\s+property=["\']og:url["\']',
    'meta\\s+property=["\']og:image(?::[^"\']+)?["\']',
    'link\\s+rel=["\']canonical["\']',
  ];
  for (const tag of existingTags) result = result.replace(new RegExp(`<${tag}[^>]*>`, 'i'), '');
  result = result.replace(/<script\s+id=["']seo-structured-data["'][\s\S]*?<\/script>/i, '');
  if (!result.includes('</head>')) throw new Error('HTML shell does not contain a closing head tag.');
  return result.replace('</head>', `    ${metadata}\n  </head>`);
}
