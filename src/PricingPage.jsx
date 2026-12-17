import { SUBSCRIPTION_PLANS } from './lib/subscriptionPricing.js';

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
];

export default function PricingPage() {
  const formatPrice = (amountCents) => new Intl.NumberFormat('lt-LT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountCents / 100);

  return <div className="min-h-screen bg-white text-slate-900">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a href="/" className="text-xl font-black tracking-tight text-[#0c4a3b]" aria-label="DSS Pro pradžia">DSS<span className="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-sm font-bold text-emerald-800">Pro</span></a>
        <nav aria-label="Pagrindinė navigacija" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
          <a href="/kainos" aria-current="page" className="text-emerald-900">Kainos</a>
          <a href="/roi-skaiciuokle" className="hover:text-emerald-800">ROI skaičiuoklė</a>
          <a href="/tinklarastis" className="hover:text-emerald-800">Tinklaraštis</a>
        </nav>
      </div>
    </header>
    <main>
      <section className="bg-[#f2f8f5]">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-emerald-700">Aiškūs planai mažoms įmonėms</p>
            <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl">Darbų saugos sistemos kaina</h1>
            <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">Fiksuota mėnesio kaina pagal darbuotojų skaičių – be mokesčio už kiekvieną parašą. Moka tik įmonės vadovas, DSS specialistams ir darbuotojams sistema nemokama.</p>
          </div>
          <img src="/dss-pro-kaina.png" alt="DSS Pro kaina: iki 20 darbuotojų 29,99 €, iki 50 – 49,99 €, iki 75 – 59,99 €, iki 200 – 129,99 € per mėnesį" width="1229" height="768" fetchPriority="high" className="mx-auto mt-8 h-auto w-full max-w-[1229px] rounded-2xl shadow-sm" />
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Pasirinkite planą pagal komandos dydį</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">Visi planai turi tas pačias DSS Pro galimybes. Mokama už įmonės vadovo planą; darbuotojams ir DSS specialistams paskyros nemokamos.</p>
        </div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SUBSCRIPTION_PLANS.map((plan) => <article key={plan.code} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h3 className="text-xl font-bold text-slate-950">{plan.name}</h3>
            <p className="mt-4 text-3xl font-black tracking-tight text-emerald-900">{formatPrice(plan.amount_cents)} €<span className="ml-1 text-sm font-medium text-slate-500">/ mėn.</span></p>
            <p className="mt-2 text-sm text-slate-600">Visi DSS Pro žurnalai ir testai</p>
            <a className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-900" href={`/?plan=${encodeURIComponent(plan.code)}#kainos`}>Pasirinkti planą</a>
          </article>)}
        </div>
      </section>
      <section className="bg-slate-50 px-5 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <p className="text-sm font-bold uppercase tracking-wider text-emerald-800">Fiksuota kaina, ne kaina už parašą</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Kiek kainuoja pasirašyti kiekvieną instruktavimą?</h2>
            <p className="mt-3 leading-7 text-slate-600">Mokant už kiekvieną pasirašytą instruktavimą, suma priklauso nuo parašų skaičiaus ir vieno parašo tarifo. Pavyzdžiui, 15 darbuotojų ir po 5 pasirašymus per mėnesį sudaro 75 pasirašymus. Jei vienas jų kainuoja 0,50 €, mėnesio suma būtų 37,50 € – daugiau nei DSS Pro planas iki 20 darbuotojų.</p>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h3 className="font-bold text-slate-950">Mokėjimas už pasirašymą</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">15 darbuotojų × 5 pasirašymų × 0,50 € už pasirašymą = <strong className="text-slate-900">37,50 €/mėn.</strong> (iliustracinis pavyzdys).</p>
            </article>
            <article className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
              <h3 className="font-bold text-emerald-950">DSS Pro – fiksuotas planas</h3>
              <p className="mt-2 text-sm leading-6 text-emerald-900">Iki 20 darbuotojų – <strong>29,99 €/mėn.</strong> Kaina nekinta dėl atliktų pasirašymų skaičiaus.</p>
            </article>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">Pasirašymo kainos pavyzdys yra iliustracinis skaičiavimas, ne kitos paslaugos kainoraštis.</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Kaip apmokama?</h2>
            <ol className="mt-5 list-decimal space-y-3 pl-5 text-sm leading-6 text-slate-700">
              <li>Užsiregistravus ir pateikus prenumeratos užsakymą įmonei išrašoma sąskaita.</li>
              <li>Sąskaitą apmokėkite per 5 dienas. Pirmojo užsakymo metu sistema šį laikotarpį veikia be apribojimų.</li>
              <li>Bandomojo prenumeratos laikotarpio nėra – prieš registraciją galite išbandyti demo be registracijos.</li>
              <li>Prenumeratą galima nutraukti el. paštu. Ji galioja iki jau apmokėto laikotarpio pabaigos.</li>
              <li>Pasibaigus prenumeratai, 2 mėnesius duomenys pasiekiami peržiūros režimu, galima atsisiųsti PDF.</li>
            </ol>
          </div>
          <aside className="flex flex-col items-start justify-center rounded-2xl bg-[#0c4a3b] p-6 text-white sm:p-8">
            <h2 className="text-2xl font-black">Pažiūrėkite, kaip veikia DSS Pro</h2>
            <p className="mt-3 text-sm leading-6 text-emerald-50">Demo galima atsidaryti iš karto, be paskyros ir registracijos.</p>
            <a href="/?demo=1" className="mt-5 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#20e090] px-5 py-3 text-sm font-bold text-[#0c4a3b] hover:bg-[#1bc880]">Išbandyti be registracijos</a>
          </aside>
        </div>
      </section>
      <section className="bg-slate-50 px-5 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Dažniausiai užduodami klausimai apie kainas</h2>
          <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
            {faqs.map((faq) => <details key={faq.question} className="border-b border-slate-200 py-5">
              <summary className="cursor-pointer font-semibold text-slate-900">{faq.question}</summary>
              <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-600">{faq.answer}</p>
            </details>)}
          </div>
        </div>
      </section>
      <section className="px-5 py-10 text-center sm:px-8 sm:py-14">
        <h2 className="text-2xl font-bold text-slate-950">Išsirinkite tinkamą planą</h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600">Pradėkite nuo nemokamos demonstracijos arba registruokitės ir pasirinkite planą savo komandai.</p>
        <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="/?demo=1" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti be registracijos</a>
          <a href="/?plan=up_to_20#kainos" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Pasirinkti planą</a>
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
