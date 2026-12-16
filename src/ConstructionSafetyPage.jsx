import { ArrowRight, Check, HardHat } from 'lucide-react';
import { constructionSafetyPage } from './constructionSafetyPageContent.js';

export default function ConstructionSafetyPage() {
  return <div className="min-h-screen bg-white text-slate-900">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a href="/" className="text-xl font-black tracking-tight text-[#0c4a3b]" aria-label="DSS Pro pradžia">
          DSS<span className="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-sm font-bold text-emerald-800">Pro</span>
        </a>
        <nav aria-label="Statybų puslapio nuorodos" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
          <a href="/#kainos" className="hover:text-emerald-800">Kainos</a>
          <a href="/roi-skaiciuokle" className="hover:text-emerald-800">ROI skaičiuoklė</a>
          <a href="/tinklarastis" className="hover:text-emerald-800">Tinklaraštis</a>
        </nav>
      </div>
    </header>

    <main>
      <section className="bg-[#f2f8f5]">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900">
              <HardHat size={15} aria-hidden="true" /> Mažoms statybos ir remonto įmonėms
            </p>
            <h1 className="mt-5 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">{constructionSafetyPage.heading}</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600">
              Tvarkykite darbuotojų instruktavimus, žurnalus ir pasirašymo būsenas vienoje vietoje. Darbuotojų sąrašą galite importuoti iš Excel, o dokumentus darbuotojai patvirtina PIN kodu telefone.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <a href="/?demo=1" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">
                Išbandyti be registracijos <ArrowRight size={16} aria-hidden="true" />
              </a>
              <a href="/#kainos" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">
                Pasirinkti planą
              </a>
            </div>
          </div>
          <img
            src={constructionSafetyPage.image}
            alt="Statybos darbuotojai su šalmais ir liemenėmis objekte, vienas pasirašo dokumentą telefone"
            className="h-56 w-full rounded-2xl object-cover shadow-lg sm:h-72 lg:h-80"
            width="1200"
            height="686"
            fetchPriority="high"
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Kai komanda dirba skirtinguose objektuose, dokumentus sunkiau suvaldyti</h2>
          <p className="mt-3 leading-7 text-slate-600">Popieriniai žurnalai, išsibarsčiusios darbo vietos ir skirtingu laiku vykstantys instruktavimai apsunkina vadovo kasdienę kontrolę.</p>
        </div>
        <ul className="mt-7 grid gap-4 md:grid-cols-3">
          {constructionSafetyPage.problems.map((problem) => <li key={problem} className="rounded-xl border border-slate-200 bg-white p-5 leading-7 text-slate-700">{problem}</li>)}
        </ul>
      </section>

      <section className="bg-slate-50 px-5 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Kaip veikia DSS Pro statybos įmonėje?</h2>
          <ol className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {constructionSafetyPage.steps.map((step, index) => <li key={step.title} className="rounded-xl border border-slate-200 bg-white p-5">
              <span className="grid size-9 place-items-center rounded-lg bg-emerald-50 text-sm font-bold text-emerald-800">{String(index + 1).padStart(2, '0')}</span>
              <h3 className="mt-4 font-bold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{step.description}</p>
            </li>)}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">DSS dokumentų tvarkymo priemonės statybos komandai</h2>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {constructionSafetyPage.included.map((item) => <article key={item.title} className="rounded-xl border border-slate-200 p-5">
            <Check size={19} className="text-emerald-700" aria-hidden="true" />
            <h3 className="mt-3 font-bold">{item.title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
          </article>)}
        </div>
        <p className="mt-5 text-xs leading-5 text-slate-500">PDF eksportas padeda pateikti turimus įrašus patikrinimo metu; konkrečių dokumentų formą ir elektroninio patvirtinimo tinkamumą vertinkite pagal jiems taikomus reikalavimus.</p>
      </section>

      <section className="bg-[#0c4a3b] px-5 py-10 text-white sm:px-8 sm:py-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-emerald-200">Aiški mėnesio kaina</p>
            <h2 className="mt-2 text-2xl font-black">Iki 20 darbuotojų – 29,99 €/mėn.</h2>
            <p className="mt-2 text-sm leading-6 text-emerald-50">Fiksuota plano kaina, ne mokestis už kiekvieną parašą.</p>
          </div>
          <a href="/#kainos" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-bold text-emerald-900 hover:bg-emerald-50">
            Pasirinkti planą <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Dažniausiai užduodami klausimai</h2>
        <div className="mt-5 divide-y divide-slate-200 border-y border-slate-200">
          {constructionSafetyPage.faqs.map((faq) => <details key={faq.question} className="group py-5">
            <summary className="cursor-pointer font-semibold text-slate-900">{faq.question}</summary>
            <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-600">{faq.answer}</p>
          </details>)}
        </div>
      </section>

      <section className="bg-slate-50 px-5 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Daugiau apie DSS dokumentus ir instruktavimus</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">Praktiniai straipsniai ir įrankiai, kurie padės įvertinti savo procesus.</p>
            </div>
            <a href="/roi-skaiciuokle" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:text-emerald-950">ROI skaičiuoklė <ArrowRight size={15} aria-hidden="true" /></a>
          </div>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {constructionSafetyPage.articles.map((article) => <li key={article.href}>
              <a href={article.href} className="flex h-full items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold leading-6 text-emerald-900 hover:border-emerald-300">
                {article.title}<ArrowRight size={16} className="mt-1 shrink-0" aria-hidden="true" />
              </a>
            </li>)}
          </ul>
        </div>
      </section>

      <section className="px-5 py-12 text-center sm:px-8 sm:py-16">
        <h2 className="text-2xl font-bold">Pažiūrėkite, kaip veikia DSS Pro</h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600">Išbandykite demonstracinę aplinką arba pasirinkite planą savo komandai.</p>
        <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="/?demo=1" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti be registracijos</a>
          <a href="/#kainos" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Pasirinkti planą</a>
        </div>
      </section>
    </main>

    <footer className="border-t border-slate-200 bg-slate-50 px-5 py-6 text-center text-xs text-slate-500">
      <nav aria-label="Poraštės nuorodos" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
        <a href="/" className="font-semibold text-emerald-800 hover:text-emerald-950">DSS Pro pradžia</a>
        <a href="/tinklarastis" className="font-semibold text-emerald-800 hover:text-emerald-950">Tinklaraštis</a>
        <a href="/kontaktai" className="font-semibold text-emerald-800 hover:text-emerald-950">Kontaktai</a>
      </nav>
    </footer>
  </div>;
}
