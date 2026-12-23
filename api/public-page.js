import { env } from 'node:process';
import { VDI_TEST_CONTENT } from '../src/vdiTestContent.js';
import { constructionSafetyPage } from '../src/constructionSafetyPageContent.js';
import { SUBSCRIPTION_PLANS } from '../src/lib/subscriptionPricing.js';
import { buildBreadcrumbList, escapeHtml, injectSeoMetadata, replaceRootContent, SITE_URL } from './seo.js';

const publicPages = {
  '/darbuotoju-instruktavimas': {
    title: 'Darbuotojų instruktavimas internetu | DSS Pro',
    description: 'Darbuotojų instruktavimas internetu: dokumentai priskiriami automatiškai, darbuotojas patvirtina telefone PIN kodu, vadovas mato, kas pasirašė. Demo be registracijos.',
    name: 'Darbuotojų instruktavimas internetu',
    type: 'WebPage',
  },
  '/kainos': {
    title: 'Darbų saugos sistemos kaina | DSS Pro',
    description: 'DSS Pro kainos mažoms įmonėms: nuo 29,99 €/mėn. iki 20 darbuotojų, fiksuota mėnesinė kaina be mokesčio už kiekvieną parašą. Demo be registracijos.',
    name: 'Darbų saugos sistemos kaina',
    type: 'WebPage',
    image: `${SITE_URL}/dss-pro-kaina.png`,
  },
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
  '/roi-skaiciuokle': {
    title: 'DSS Pro ROI skaičiuoklė | Įvertinkite galimą sutaupymą',
    description: 'Apskaičiuokite, kiek laiko ir lėšų įmonė gali sutaupyti DSS dokumentus ir parašus tvarkydama su DSS Pro.',
    name: 'DSS Pro ROI skaičiuoklė',
    type: 'WebPage',
  },
  [constructionSafetyPage.path]: {
    title: constructionSafetyPage.title,
    description: constructionSafetyPage.description,
    name: constructionSafetyPage.heading,
    type: 'WebPage',
    image: `${SITE_URL}${constructionSafetyPage.image}`,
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

  if (path === '/kainos') {
    schema.mainEntity = {
      '@type': 'OfferCatalog',
      name: 'DSS Pro planai',
      itemListElement: SUBSCRIPTION_PLANS.map((plan) => ({
        '@type': 'Offer',
        name: plan.name,
        price: plan.amount_cents / 100,
        priceCurrency: 'EUR',
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price: plan.amount_cents / 100,
          priceCurrency: 'EUR',
          unitCode: 'MON',
        },
      })),
    };
  }

  return schemas;
}

function renderPricingContent() {
  const plans = SUBSCRIPTION_PLANS.map((plan) => `
    <article class="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h3 class="text-xl font-bold text-slate-950">${escapeHtml(plan.name)}</h3>
      <p class="mt-4 text-3xl font-black tracking-tight text-emerald-900">${new Intl.NumberFormat('lt-LT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(plan.amount_cents / 100)} €<span class="ml-1 text-sm font-medium text-slate-500">/ mėn.</span></p>
      <p class="mt-2 text-sm text-slate-600">Visi DSS Pro žurnalai ir testai</p>
      <a class="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-900" href="/?plan=${escapeHtml(plan.code)}#kainos">Pasirinkti planą</a>
    </article>
  `).join('');
  const faqs = [
    {
      question: 'Kas nutinka, jei darbuotojų daugiau nei plane?',
      answer: 'Pasirinkite planą, kurio darbuotojų limitas atitinka įmonės komandą. Jei darbuotojų skaičius viršija dabartinio plano limitą, plane nenumatytos darbuotojų vietos gali būti neprieinamos, kol planas nepakeistas.',
    },
    {
      question: 'Ar galiu pakeisti pasirinktą planą?',
      answer: 'Taip. Aktyvią prenumeratą galima pakeisti paskyroje pagal darbuotojų skaičių. Plano pakeitimas įsigalioja iškart; padidinus planą išrašoma kainų skirtumo sąskaita, kurią reikia apmokėti per 5 dienas.',
    },
    {
      question: 'Ar darbuotojams reikia įdiegti programėlę?',
      answer: 'Ne. Darbuotojai ir DSS specialistai gali naudotis sistema interneto naršyklėje; atskiros programėlės diegti nereikia.',
    },
    {
      question: 'Ar galiu DSS Pro išbandyti prieš registraciją?',
      answer: 'Taip. Pirmiausia atsidarykite demonstracinę aplinką be registracijos. Bandomojo prenumeratos laikotarpio nėra.',
    },
  ].map((faq) => `
    <details class="border-b border-slate-200 py-5">
      <summary class="cursor-pointer font-semibold text-slate-900">${escapeHtml(faq.question)}</summary>
      <p class="mt-3 max-w-4xl text-sm leading-6 text-slate-600">${escapeHtml(faq.answer)}</p>
    </details>
  `).join('');

  return `<div class="min-h-screen bg-white text-slate-900">
    <header class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a href="/" class="text-xl font-black tracking-tight text-[#0c4a3b]" aria-label="DSS Pro pradžia">DSS<span class="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-sm font-bold text-emerald-800">Pro</span></a>
        <nav aria-label="Pagrindinė navigacija" class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
          <a href="/kainos" aria-current="page" class="text-emerald-900">Kainos</a>
          <a href="/roi-skaiciuokle" class="hover:text-emerald-800">ROI skaičiuoklė</a>
          <a href="/tinklarastis" class="hover:text-emerald-800">Tinklaraštis</a>
        </nav>
      </div>
    </header>
    <main>
      <section class="bg-[#f2f8f5]">
        <div class="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
          <div class="mx-auto max-w-3xl text-center">
            <p class="text-sm font-bold uppercase tracking-[0.16em] text-emerald-700">Aiškūs planai mažoms įmonėms</p>
            <h1 class="mt-3 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl">Darbų saugos sistemos kaina</h1>
            <p class="mt-4 text-base leading-7 text-slate-600 sm:text-lg">Fiksuota mėnesio kaina pagal darbuotojų skaičių – be mokesčio už kiekvieną parašą. Moka tik įmonės vadovas, DSS specialistams ir darbuotojams sistema nemokama.</p>
          </div>
          <img src="/dss-pro-kaina.png" alt="DSS Pro kaina: iki 20 darbuotojų 29,99 €, iki 50 – 49,99 €, iki 75 – 59,99 €, iki 200 – 129,99 € per mėnesį" width="1229" height="768" fetchpriority="high" class="mx-auto mt-8 h-auto w-full max-w-[1229px] rounded-2xl shadow-sm">
        </div>
      </section>
      <section class="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div class="mx-auto max-w-3xl text-center">
          <h2 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Pasirinkite planą pagal komandos dydį</h2>
          <p class="mt-3 text-sm leading-6 text-slate-600 sm:text-base">Visi planai turi tas pačias DSS Pro galimybes. Mokama už įmonės vadovo planą; darbuotojams ir DSS specialistams paskyros nemokamos.</p>
        </div>
        <div class="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">${plans}</div>
      </section>
      <section class="bg-slate-50 px-5 py-10 sm:px-8 sm:py-14">
        <div class="mx-auto max-w-6xl">
          <div class="max-w-3xl">
            <p class="text-sm font-bold uppercase tracking-wider text-emerald-800">Fiksuota kaina, ne kaina už parašą</p>
            <h2 class="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Kiek kainuoja pasirašyti kiekvieną instruktavimą?</h2>
            <p class="mt-3 leading-7 text-slate-600">Mokant už kiekvieną pasirašytą instruktavimą, suma priklauso nuo parašų skaičiaus ir vieno parašo tarifo. Pavyzdžiui, 15 darbuotojų ir po 5 pasirašymus per mėnesį sudaro 75 pasirašymus. Jei vienas jų kainuoja 0,50 €, mėnesio suma būtų 37,50 € – daugiau nei DSS Pro planas iki 20 darbuotojų.</p>
          </div>
          <div class="mt-6 grid gap-4 md:grid-cols-2">
            <article class="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h3 class="font-bold text-slate-950">Mokėjimas už pasirašymą</h3>
              <p class="mt-2 text-sm leading-6 text-slate-600">15 darbuotojų × 5 pasirašymų × 0,50 € už pasirašymą = <strong class="text-slate-900">37,50 €/mėn.</strong> (iliustracinis pavyzdys).</p>
            </article>
            <article class="rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
              <h3 class="font-bold text-emerald-950">DSS Pro – fiksuotas planas</h3>
              <p class="mt-2 text-sm leading-6 text-emerald-900">Iki 20 darbuotojų – <strong>29,99 €/mėn.</strong> Kaina nekinta dėl atliktų pasirašymų skaičiaus.</p>
            </article>
          </div>
          <p class="mt-3 text-xs leading-5 text-slate-500">Pasirašymo kainos pavyzdys yra iliustracinis skaičiavimas, ne kitos paslaugos kainoraštis.</p>
        </div>
      </section>
      <section class="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div class="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Kaip apmokama?</h2>
            <ol class="mt-5 list-decimal space-y-3 pl-5 text-sm leading-6 text-slate-700">
              <li>Užsiregistravus ir pateikus prenumeratos užsakymą įmonei išrašoma sąskaita.</li>
              <li>Sąskaitą apmokėkite per 5 dienas. Pirmojo užsakymo metu sistema šį laikotarpį veikia be apribojimų.</li>
              <li>Bandomojo prenumeratos laikotarpio nėra – prieš registraciją galite išbandyti demo be registracijos.</li>
              <li>Prenumeratą galima nutraukti el. paštu. Ji galioja iki jau apmokėto laikotarpio pabaigos.</li>
              <li>Pasibaigus prenumeratai, 2 mėnesius duomenys pasiekiami peržiūros režimu, galima atsisiųsti PDF.</li>
            </ol>
          </div>
          <aside class="flex flex-col items-start justify-center rounded-2xl bg-[#0c4a3b] p-6 text-white sm:p-8">
            <h2 class="text-2xl font-black">Pažiūrėkite, kaip veikia DSS Pro</h2>
            <p class="mt-3 text-sm leading-6 text-emerald-50">Demo galima atsidaryti iš karto, be paskyros ir registracijos.</p>
            <a href="/?demo=1" class="mt-5 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#20e090] px-5 py-3 text-sm font-bold text-[#0c4a3b] hover:bg-[#1bc880]">Išbandyti be registracijos</a>
          </aside>
        </div>
      </section>
      <section class="bg-slate-50 px-5 py-10 sm:px-8 sm:py-14">
        <div class="mx-auto max-w-4xl">
          <h2 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Dažniausiai užduodami klausimai apie kainas</h2>
          <div class="mt-4 divide-y divide-slate-200 border-y border-slate-200">${faqs}</div>
        </div>
      </section>
      <section class="px-5 py-10 text-center sm:px-8 sm:py-14">
        <h2 class="text-2xl font-bold text-slate-950">Išsirinkite tinkamą planą</h2>
        <p class="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600">Pradėkite nuo nemokamos demonstracijos arba registruokitės ir pasirinkite planą savo komandai.</p>
        <div class="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="/?demo=1" class="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti be registracijos</a>
          <a href="/?plan=up_to_20#kainos" class="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Pasirinkti planą</a>
        </div>
      </section>
    </main>
    <footer class="border-t border-slate-200 bg-slate-50 px-5 py-6 text-center text-xs text-slate-500">
      <nav aria-label="Poraštės nuorodos" class="flex flex-wrap justify-center gap-x-5 gap-y-2">
        <a href="/" class="font-semibold text-emerald-800 hover:text-emerald-950">DSS Pro pradžia</a>
        <a href="/tinklarastis" class="font-semibold text-emerald-800 hover:text-emerald-950">Tinklaraštis</a>
        <a href="/kontaktai" class="font-semibold text-emerald-800 hover:text-emerald-950">Kontaktai</a>
      </nav>
    </footer>
  </div>`;
}

function renderVdiTestsContent() {
  const categories = VDI_TEST_CONTENT.categories.map((category) => `
    <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 class="font-bold text-slate-950">${escapeHtml(category.title)}</h3>
      <p class="mt-2 text-sm leading-6 text-slate-600">${escapeHtml(category.description)}</p>
      <span class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-800">${escapeHtml(VDI_TEST_CONTENT.selectionAction)} <span aria-hidden="true">→</span></span>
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
  </main>`;
}

function renderEmployeeTrainingContent() {
  return `<div class="min-h-screen bg-white text-slate-900">
    <header class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a href="/" class="text-xl font-black tracking-tight text-[#0c4a3b]" aria-label="DSS Pro pradžia">DSS<span class="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-sm font-bold text-emerald-800">Pro</span></a>
        <nav aria-label="Pagrindinė navigacija" class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
          <a href="/kainos" class="hover:text-emerald-800">Kainos</a>
          <a href="/roi-skaiciuokle" class="hover:text-emerald-800">ROI skaičiuoklė</a>
          <a href="/tinklarastis" class="hover:text-emerald-800">Tinklaraštis</a>
        </nav>
      </div>
    </header>
    <main>
      <section class="bg-[#f2f8f5]">
        <div class="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
          <p class="text-sm font-bold uppercase tracking-[0.16em] text-emerald-700">DSS Pro darbuotojų instruktavimas</p>
          <h1 class="mt-3 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">Darbuotojų instruktavimas internetu</h1>
          <p class="mt-5 text-base leading-8 text-slate-700">Darbuotojų instruktavimas neturi reikšti popierinių žurnalų, parašų rinkimo po objektus ir klausimo „ar tas jau pasirašė?“. DSS Pro sistemoje instruktavimo dokumentai darbuotojui priskiriami automatiškai, o jis juos patvirtina telefone PIN kodu — iš bet kurios vietos, be spausdintuvo ir be susitikimo.</p>
          <div class="mt-7 flex flex-col gap-3 sm:flex-row">
            <a href="/?demo=1" class="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti demo be registracijos</a>
            <a href="/kainos" class="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Kainos</a>
          </div>
        </div>
      </section>
      <article class="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
        <h2 class="text-2xl font-bold tracking-tight sm:text-3xl">Kaip tai veikia</h2>
        <ol class="mt-6 space-y-5 text-base leading-8 text-slate-700">
          <li><strong>1.</strong> Vadovas prideda darbuotoją. Po vieną arba visus iš karto iš Excel failo. Pasirinkus dokumentų ruošinį, darbuotojui automatiškai priskiriami reikalingi žurnalai, instrukcijos ir testai.</li>
          <li><strong>2.</strong> Darbuotojas gauna kvietimą el. paštu. Susikuria slaptažodį ir 4 skaitmenų PIN kodą. Jokių programėlių diegti nereikia — viskas veikia naršyklėje telefone.</li>
          <li><strong>3.</strong> Darbuotojas perskaito ir patvirtina. Atidaro dokumentą, jei priskirtas testas — pirmiau jį išlaiko, tada patvirtina susipažinimą PIN kodu ir parašu. Įrašas iškart atsiranda žurnale su data ir laiku.</li>
          <li><strong>4.</strong> Vadovas mato viską vienoje vietoje. Kas pasirašė, kas dar ne, kieno dokumentai baigiasi. Jei darbuotojas delsia, vadovas vienu paspaudimu išsiunčia priminimą.</li>
        </ol>
        <h2 class="mt-10 text-2xl font-bold tracking-tight sm:text-3xl">Ką gauna vadovas</h2>
        <ul class="mt-5 list-disc space-y-3 pl-5 text-base leading-8 text-slate-700">
          <li>Jokio parašų medžiojimo. Sistema rodo kiekvieno darbuotojo būseną: pasirašyta, nepradėta, neužbaigta, kvietimo nepriėmė.</li>
          <li>Žurnalai susidaro patys. Instruktavimų įrašai kaupiami elektroniniame žurnale, kurį bet kada galima atsisiųsti PDF formatu — pavyzdžiui, VDI patikrinimui.</li>
          <li>Terminų kontrolė. Matyti, kada baigiasi medicininės apžiūros, pažymėjimai ir pakartotinio instruktavimo terminai.</li>
          <li>35 paruošti šablonai. Instrukcijos, žurnalai, protokolai ir kortelės jau paruošti — nereikia kurti dokumentų nuo nulio.</li>
        </ul>
        <h2 class="mt-10 text-2xl font-bold tracking-tight sm:text-3xl">Kiek tai kainuoja</h2>
        <p class="mt-4 text-base leading-8 text-slate-700">Sistema kainuoja nuo 29,99 €/mėn. įmonei iki 20 darbuotojų. Moka tik įmonės vadovas — darbuotojams ir DSS specialistams nemokama. Kaina fiksuota, nepriklauso nuo pasirašymų skaičiaus. <a href="/kainos" class="font-semibold text-emerald-800 underline hover:text-emerald-950">Peržiūrėkite visas kainas</a>.</p>
        <h2 class="mt-10 text-2xl font-bold tracking-tight sm:text-3xl">Dažni klausimai</h2>
        <div class="mt-5 divide-y divide-slate-200 border-y border-slate-200">
          <details class="group py-5"><summary class="cursor-pointer font-semibold text-slate-900">Ar darbuotojui reikia diegti programėlę?</summary><p class="mt-3 text-base leading-8 text-slate-700">Ne. Viskas veikia telefono naršyklėje, darbuotojas prisijungia per kvietimo nuorodą.</p></details>
          <details class="group py-5"><summary class="cursor-pointer font-semibold text-slate-900">Ar PIN patvirtinimas tinka VDI patikrinimui?</summary><p class="mt-3 text-base leading-8 text-slate-700">PIN yra vidinis susipažinimo patvirtinimas su data, laiku ir parašu. Įmonė turi tvarkingą elektroninį žurnalą, kurį galima pateikti PDF formatu. Tai nėra kvalifikuotas elektroninis parašas. Plačiau: <a href="/tinklarastis/elektroniniai-dss-zurnalai-pin-parasai-vdi-patikrinimas" class="font-semibold text-emerald-800 underline">elektroniniai DSS žurnalai ir PIN parašai per VDI patikrinimą</a>.</p></details>
          <details class="group py-5"><summary class="cursor-pointer font-semibold text-slate-900">Kiek užtrunka pradėti?</summary><p class="mt-3 text-base leading-8 text-slate-700">Darbuotojus galima <a href="/tinklarastis/kaip-perkelti-darbuotojus-i-elektronine-dss-sistema" class="font-semibold text-emerald-800 underline">įkelti iš Excel failo per kelias minutes</a>. Pasirinkus ruošinį, dokumentai priskiriami automatiškai ir kvietimai išsiunčiami iš karto.</p></details>
          <details class="group py-5"><summary class="cursor-pointer font-semibold text-slate-900">Kas, jei darbuotojas nepasirašo?</summary><p class="mt-3 text-base leading-8 text-slate-700">Vadovas mato tai būsenų sąraše ir gali išsiųsti priminimą vienu paspaudimu.</p></details>
        </div>
        <p class="mt-10 text-base leading-8 text-slate-700">Pabandykite patys — demo veikia be registracijos, matysite vadovo ir darbuotojo vaizdą.</p>
        <p class="mt-5 text-sm leading-6 text-slate-500">Parengė Mindaugas, išlaikęs VDI egzaminą darbdaviui atstovaujančiam asmeniui.</p>
      </article>
      <section class="bg-slate-50 px-5 py-12 text-center sm:px-8 sm:py-16">
        <p class="text-sm font-bold text-emerald-800">Dirbate statybų ar remonto įmonėje?</p>
        <h2 class="mt-2 text-2xl font-bold"><a href="/darbu-sauga-statybai" class="hover:text-emerald-800">Žiūrėkite darbuotojų saugos sprendimą statybų ir remonto įmonėms</a></h2>
        <div class="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="/?demo=1" class="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti demo be registracijos</a>
          <a href="/kainos" class="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Peržiūrėti kainas</a>
        </div>
      </section>
    </main>
    <footer class="border-t border-slate-200 bg-slate-50 px-5 py-6 text-center text-xs text-slate-500">
      <nav aria-label="Poraštės nuorodos" class="flex flex-wrap justify-center gap-x-5 gap-y-2">
        <a href="/" class="font-semibold text-emerald-800">DSS Pro pradžia</a>
        <a href="/kainos" class="font-semibold text-emerald-800">Kainos</a>
        <a href="/darbuotoju-instruktavimas" class="font-semibold text-emerald-800">Darbuotojų instruktavimas</a>
        <a href="/tinklarastis" class="font-semibold text-emerald-800">Tinklaraštis</a>
      </nav>
    </footer>
  </div>`;
}

function renderConstructionSafetyContent() {
  const problems = constructionSafetyPage.problems
    .map((problem) => `<li class="rounded-xl border border-slate-200 bg-white p-5 leading-7 text-slate-700">${escapeHtml(problem)}</li>`)
    .join('');
  const steps = constructionSafetyPage.steps
    .map((step, index) => `<li class="rounded-xl border border-slate-200 bg-white p-5"><span class="grid size-9 place-items-center rounded-lg bg-emerald-50 text-sm font-bold text-emerald-800">${String(index + 1).padStart(2, '0')}</span><h3 class="mt-4 font-bold">${escapeHtml(step.title)}</h3><p class="mt-2 text-sm leading-6 text-slate-600">${escapeHtml(step.description)}</p></li>`)
    .join('');
  const included = constructionSafetyPage.included
    .map((item) => `<article class="rounded-xl border border-slate-200 p-5"><h3 class="font-bold">${escapeHtml(item.title)}</h3><p class="mt-2 text-sm leading-6 text-slate-600">${escapeHtml(item.description)}</p></article>`)
    .join('');
  const faqs = constructionSafetyPage.faqs
    .map((faq) => `<details class="group py-5"><summary class="cursor-pointer font-semibold text-slate-900">${escapeHtml(faq.question)}</summary><p class="mt-3 max-w-4xl text-sm leading-6 text-slate-600">${escapeHtml(faq.answer)}</p></details>`)
    .join('');
  const articles = constructionSafetyPage.articles
    .map((article) => `<li><a href="${escapeHtml(article.href)}" class="flex h-full items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold leading-6 text-emerald-900 hover:border-emerald-300">${escapeHtml(article.title)} <span aria-hidden="true">→</span></a></li>`)
    .join('');

  return `<div class="min-h-screen bg-white text-slate-900">
    <header class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a href="/" class="text-xl font-black tracking-tight text-[#0c4a3b]" aria-label="DSS Pro pradžia">DSS<span class="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-sm font-bold text-emerald-800">Pro</span></a>
        <nav aria-label="Statybų puslapio nuorodos" class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
          <a href="/kainos" class="hover:text-emerald-800">Kainos</a>
          <a href="/roi-skaiciuokle" class="hover:text-emerald-800">ROI skaičiuoklė</a>
          <a href="/tinklarastis" class="hover:text-emerald-800">Tinklaraštis</a>
        </nav>
      </div>
    </header>
    <main>
      <section class="bg-[#f2f8f5]">
        <div class="mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
          <div>
            <p class="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900">Mažoms statybos ir remonto įmonėms</p>
            <h1 class="mt-5 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">${escapeHtml(constructionSafetyPage.heading)}</h1>
            <p class="mt-5 max-w-2xl text-base leading-7 text-slate-600">Tvarkykite darbuotojų instruktavimus, žurnalus ir pasirašymo būsenas vienoje vietoje. Darbuotojų sąrašą galite importuoti iš Excel, o dokumentus darbuotojai patvirtina PIN kodu telefone.</p>
            <div class="mt-7 flex flex-col gap-3 sm:flex-row">
              <a href="/?demo=1" class="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti be registracijos</a>
              <a href="/kainos" class="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Pasirinkti planą</a>
            </div>
          </div>
          <img src="${escapeHtml(constructionSafetyPage.image)}" alt="Statybos darbuotojai su šalmais ir liemenėmis objekte, vienas pasirašo dokumentą telefone" width="1200" height="686" fetchpriority="high" class="h-56 w-full rounded-2xl object-cover shadow-lg sm:h-72 lg:h-80">
        </div>
      </section>
      <section class="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div class="max-w-3xl"><h2 class="text-2xl font-bold tracking-tight sm:text-3xl">Kai komanda dirba skirtinguose objektuose, dokumentus sunkiau suvaldyti</h2><p class="mt-3 leading-7 text-slate-600">Popieriniai žurnalai, išsibarsčiusios darbo vietos ir skirtingu laiku vykstantys instruktavimai apsunkina vadovo kasdienę kontrolę.</p></div>
        <ul class="mt-7 grid gap-4 md:grid-cols-3">${problems}</ul>
      </section>
      <section class="bg-slate-50 px-5 py-12 sm:px-8 sm:py-16">
        <div class="mx-auto max-w-6xl"><h2 class="text-2xl font-bold tracking-tight sm:text-3xl">Kaip veikia DSS Pro statybos įmonėje?</h2><ol class="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">${steps}</ol></div>
      </section>
      <section class="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <h2 class="text-2xl font-bold tracking-tight sm:text-3xl">DSS dokumentų tvarkymo priemonės statybos komandai</h2>
        <div class="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${included}</div>
        <p class="mt-5 text-xs leading-5 text-slate-500">PDF eksportas padeda pateikti turimus įrašus patikrinimo metu; konkrečių dokumentų formą ir elektroninio patvirtinimo tinkamumą vertinkite pagal jiems taikomus reikalavimus.</p>
      </section>
      <section class="bg-[#0c4a3b] px-5 py-10 text-white sm:px-8 sm:py-12">
        <div class="mx-auto flex max-w-6xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div><p class="text-sm font-bold text-emerald-200">Aiški mėnesio kaina</p><h2 class="mt-2 text-2xl font-black">Iki 20 darbuotojų – 29,99 €/mėn.</h2><p class="mt-2 text-sm leading-6 text-emerald-50">Fiksuota plano kaina, ne mokestis už kiekvieną parašą.</p></div><a href="/kainos" class="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-bold text-emerald-900 hover:bg-emerald-50">Pasirinkti planą</a></div>
      </section>
      <section class="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <h2 class="text-2xl font-bold tracking-tight sm:text-3xl">Dažniausiai užduodami klausimai</h2><div class="mt-5 divide-y divide-slate-200 border-y border-slate-200">${faqs}</div>
      </section>
      <section class="bg-slate-50 px-5 py-12 sm:px-8 sm:py-16">
        <div class="mx-auto max-w-6xl"><div class="flex flex-wrap items-end justify-between gap-3"><div><h2 class="text-2xl font-bold tracking-tight sm:text-3xl">Daugiau apie DSS dokumentus ir instruktavimus</h2><p class="mt-2 text-sm leading-6 text-slate-600">Praktiniai straipsniai ir įrankiai, kurie padės įvertinti savo procesus.</p></div><a href="/roi-skaiciuokle" class="text-sm font-semibold text-emerald-800 hover:text-emerald-950">ROI skaičiuoklė →</a></div><ul class="mt-5 grid gap-3 sm:grid-cols-2">${articles}</ul></div>
      </section>
      <section class="px-5 py-12 text-center sm:px-8 sm:py-16"><h2 class="text-2xl font-bold">Pažiūrėkite, kaip veikia DSS Pro</h2><p class="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600">Išbandykite demonstracinę aplinką arba pasirinkite planą savo komandai.</p><div class="mt-5 flex flex-col justify-center gap-3 sm:flex-row"><a href="/?demo=1" class="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti be registracijos</a><a href="/kainos" class="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Pasirinkti planą</a></div></section>
    </main>
    <footer class="border-t border-slate-200 bg-slate-50 px-5 py-6 text-center text-xs text-slate-500"><nav aria-label="Poraštės nuorodos" class="flex flex-wrap justify-center gap-x-5 gap-y-2"><a href="/" class="font-semibold text-emerald-800 hover:text-emerald-950">DSS Pro pradžia</a><a href="/tinklarastis" class="font-semibold text-emerald-800 hover:text-emerald-950">Tinklaraštis</a><a href="/kontaktai" class="font-semibold text-emerald-800 hover:text-emerald-950">Kontaktai</a></nav></footer>
  </div>`;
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
    const body = path === '/vdi-testai'
      ? renderVdiTestsContent()
      : path === '/darbuotoju-instruktavimas'
        ? renderEmployeeTrainingContent()
      : path === constructionSafetyPage.path
        ? renderConstructionSafetyContent()
        : path === '/kainos'
          ? renderPricingContent()
        : '';
    const html = replaceRootContent(shell, body);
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
