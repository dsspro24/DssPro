import { env } from 'node:process';
import { VDI_TEST_CONTENT } from '../src/vdiTestContent.js';
import { buildBreadcrumbList, escapeHtml, injectSeoMetadata, replaceRootContent, SITE_URL } from './seo.js';

const publicPages = {
  '/apie-mus': {
    title: 'Apie DSS Pro | Darbuotojų saugos procesų sistema',
    description: 'Sužinokite, kaip DSS Pro padeda įmonėms tvarkyti darbuotojų instruktavimus, testus, saugos žurnalus, parašus ir dokumentus.',
    name: 'Apie DSS Pro',
    type: 'AboutPage',
  },
  '/kontaktai': {
    title: 'Kontaktai | DSS Pro',
    description: 'Susisiekite su DSS Pro el. paštu klausimais apie sistemą, planus, registraciją ar bendradarbiavimą.',
    name: 'Kontaktai',
    type: 'ContactPage',
  },
  '/vdi-testai': {
    title: VDI_TEST_CONTENT.metaTitle,
    description: VDI_TEST_CONTENT.description,
    name: VDI_TEST_CONTENT.title,
    type: 'CollectionPage',
  },
  '/naudojimo-salygos': {
    title: 'Naudojimo sąlygos | DSS Pro',
    description: 'DSS Pro naudojimo sąlygos įmonėms ir profesinei veiklai.',
    name: 'Naudojimo sąlygos',
    type: 'WebPage',
    terms: true,
  },
  '/privatumo-politika': {
    title: 'Privatumo politika | DSS Pro',
    description: 'Sužinokite, kaip DSS Pro tvarko svetainės ir paslaugos naudotojų asmens duomenis.',
    name: 'Privatumo politika',
    type: 'WebPage',
  },
};

function getPath(request) {
  const queryPath = typeof request.query?.path === 'string' ? request.query.path : '';
  if (queryPath) return queryPath;
  return new URL(request.url, 'https://request.invalid').searchParams.get('path') ?? '';
}

async function getTermsRobots() {
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return 'noindex,nofollow';

  const settingsUrl = new URL('/rest/v1/site_legal_settings?select=terms_status&id=eq.true', supabaseUrl);
  const settingsResponse = await fetch(settingsUrl, {
    headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
  });
  if (!settingsResponse.ok) throw new Error(`Terms visibility query failed (${settingsResponse.status}).`);
  const settings = await settingsResponse.json();
  if (!Array.isArray(settings)) throw new Error('Terms visibility query returned an invalid response.');
  return settings[0]?.terms_status === 'published' ? 'index,follow,max-image-preview:large' : 'noindex,nofollow';
}

function pageStructuredData(path, page) {
  const pageUrl = `${SITE_URL}${path}`;
  const schema = {
    '@type': page.type,
    '@id': `${pageUrl}#webpage`,
    name: page.name,
    url: pageUrl,
    inLanguage: 'lt-LT',
    isPartOf: { '@id': `${SITE_URL}/#website` },
  };
  if (page.type === 'AboutPage' || page.type === 'ContactPage') {
    schema.about = { '@id': `${SITE_URL}/#organization` };
  }

  const schemas = [schema, buildBreadcrumbList([
    { name: 'Pradžia', url: `${SITE_URL}/` },
    { name: page.name, url: pageUrl },
  ])];

  if (path === '/vdi-testai') {
    schema.mainEntity = {
      '@type': 'ItemList',
      itemListElement: VDI_TEST_CONTENT.categories.map((category, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: category.title,
      })),
    };
  }

  return schemas;
}

function renderVdiTestsContent() {
  const categories = VDI_TEST_CONTENT.categories.map((category) => `
    <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 class="font-bold text-slate-950">${escapeHtml(category.title)}</h3>
      <p class="mt-2 text-sm leading-6 text-slate-600">${escapeHtml(category.description)}</p>
    </article>
  `).join('');
  const preparationPoints = VDI_TEST_CONTENT.preparation.points
    .map((point) => `<li>${escapeHtml(point)}</li>`)
    .join('');

  return `<main class="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
    <div class="mb-8">
      <p class="mb-2 text-sm font-bold uppercase tracking-[0.16em] text-emerald-700">Savarankiškas pasiruošimas</p>
      <h1 class="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">${escapeHtml(VDI_TEST_CONTENT.title)}</h1>
      <p class="mt-3 max-w-3xl text-sm leading-6 text-slate-600 sm:text-base">${escapeHtml(VDI_TEST_CONTENT.description)}</p>
    </div>
    <section>
      <h2 class="mb-4 text-xl font-bold text-slate-950">${escapeHtml(VDI_TEST_CONTENT.selectionTitle)}</h2>
      <div class="grid gap-4 md:grid-cols-2">${categories}</div>
    </section>
    <div class="mt-8 grid gap-5 lg:grid-cols-2">
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 class="text-xl font-bold text-slate-950">${escapeHtml(VDI_TEST_CONTENT.preparation.title)}</h2>
        <p class="mt-3 text-sm leading-6 text-slate-600">${escapeHtml(VDI_TEST_CONTENT.preparation.description)}</p>
        <ul class="mt-4 list-disc space-y-3 pl-5 text-sm leading-6 text-slate-700">${preparationPoints}</ul>
        <p class="mt-4 text-xs leading-5 text-slate-500">${escapeHtml(VDI_TEST_CONTENT.preparation.note)}</p>
      </section>
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 class="text-xl font-bold text-slate-950">${escapeHtml(VDI_TEST_CONTENT.learning.title)}</h2>
        <p class="mt-3 text-sm leading-6 text-slate-600">${escapeHtml(VDI_TEST_CONTENT.learning.description)}</p>
        <a class="mt-4 inline-flex font-semibold text-emerald-800 underline hover:text-emerald-950" href="${escapeHtml(VDI_TEST_CONTENT.learning.articleUrl)}">${escapeHtml(VDI_TEST_CONTENT.learning.articleTitle)}</a>
      </section>
    </div>
    <aside class="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-7">
      <h2 class="text-lg font-bold text-slate-950">Darbų saugos testai ir parašai jūsų įmonei</h2>
      <p class="mt-2 text-sm leading-6 text-slate-700">${escapeHtml(VDI_TEST_CONTENT.business.description)}</p>
      <a class="mt-4 inline-flex rounded-lg bg-[#0c4a3b] px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-900" href="${escapeHtml(VDI_TEST_CONTENT.business.url)}">Išbandyti DSS Pro nemokamai</a>
    </aside>
  </main>`;
}

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).send('Method not allowed');
  }

  let path;
  try {
    path = getPath(request);
  } catch {
    return response.status(400).send('Invalid page path.');
  }
  const page = publicPages[path];
  if (!page) return response.status(404).send('Page not found.');

  try {
    const shellResponse = await fetch(`${SITE_URL}/`);
    if (!shellResponse.ok) {
      console.error(`Public page HTML shell request failed (${shellResponse.status}).`);
      return response.status(502).send('Page content is temporarily unavailable.');
    }

    let robots = 'index,follow,max-image-preview:large';
    if (page.terms) {
      try {
        robots = await getTermsRobots();
      } catch (error) {
        console.error('Could not determine whether terms are published:', error);
        robots = 'noindex,nofollow';
      }
    }

    const shell = injectSeoMetadata(await shellResponse.text(), {
      ...page,
      canonical: path,
      robots,
      structuredData: pageStructuredData(path, page),
    });
    const html = replaceRootContent(shell, path === '/vdi-testai' ? renderVdiTestsContent() : '');
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('Cache-Control', page.terms
      ? 'public, s-maxage=60, stale-while-revalidate=300'
      : 'public, s-maxage=3600, stale-while-revalidate=86400');
    response.setHeader('X-Robots-Tag', robots.replace(',', ', '));
    if (request.method === 'HEAD') return response.status(200).end();
    return response.status(200).send(html);
  } catch (error) {
    console.error('Public page SEO rendering failed:', error);
    return response.status(502).send('Page content is temporarily unavailable.');
  }
}
