import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Calculator, CheckCircle2 } from 'lucide-react';
import { calculateRoi, ROI_DEFAULTS } from './lib/roiCalculator.js';

const SITE_URL = 'https://www.dsspro.lt';
const CURRENCY_FORMAT = new Intl.NumberFormat('lt-LT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const NUMBER_FORMAT = new Intl.NumberFormat('lt-LT', { maximumFractionDigits: 1 });
const PERCENT_FORMAT = new Intl.NumberFormat('lt-LT', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function updateCalculatorMetadata() {
  const title = 'DSS Pro ROI skaičiuoklė | Įvertinkite galimą sutaupymą';
  const description = 'Apskaičiuokite, kiek laiko ir lėšų įmonė gali sutaupyti DSS dokumentus ir parašus tvarkydama su DSS Pro.';
  const canonical = `${SITE_URL}/roi-skaiciuokle`;
  const originalTitle = document.title;
  const tags = [
    { selector: 'meta[name="description"]', attribute: 'name', key: 'description', value: description },
    { selector: 'meta[property="og:title"]', attribute: 'property', key: 'og:title', value: title },
    { selector: 'meta[property="og:description"]', attribute: 'property', key: 'og:description', value: description },
    { selector: 'meta[property="og:url"]', attribute: 'property', key: 'og:url', value: canonical },
  ];
  const previousTags = tags.map(({ selector }) => {
    const element = document.head.querySelector(selector);
    return { element, content: element?.content, existed: Boolean(element) };
  });
  tags.forEach(({ selector, attribute, key, value }) => {
    let element = document.head.querySelector(selector);
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(attribute, key);
      document.head.append(element);
    }
    element.content = value;
  });

  let canonicalLink = document.head.querySelector('link[rel="canonical"]');
  const createdCanonical = !canonicalLink;
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.rel = 'canonical';
    document.head.append(canonicalLink);
  }
  const originalCanonical = canonicalLink.href;
  canonicalLink.href = canonical;
  document.title = title;

  return () => {
    document.title = originalTitle;
    tags.forEach(({ selector }, index) => {
      const previous = previousTags[index];
      if (previous.existed) previous.element.content = previous.content;
      else document.head.querySelector(selector)?.remove();
    });
    if (createdCanonical) canonicalLink.remove();
    else canonicalLink.href = originalCanonical;
  };
}

function formatCurrency(value) {
  return CURRENCY_FORMAT.format(value);
}

function formatNumber(value) {
  return NUMBER_FORMAT.format(value);
}

function RangeInput({ id, label, value, min, max, step = 1, unit, onChange, formatValue = formatNumber }) {
  return (
    <div>
      <div className="mb-2 flex items-start justify-between gap-4">
        <label htmlFor={id} className="text-sm font-semibold leading-6 text-slate-800">{label}</label>
        <output htmlFor={id} className="shrink-0 rounded-lg bg-emerald-50 px-3 py-1 text-sm font-bold tabular-nums text-emerald-900">
          {formatValue(value)}{unit ? ` ${unit}` : ''}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer accent-emerald-700"
      />
      <div className="mt-1 flex justify-between text-xs tabular-nums text-slate-500">
        <span>{formatValue(min)}{unit ? ` ${unit}` : ''}</span>
        <span>{formatValue(max)}{unit ? ` ${unit}` : ''}</span>
      </div>
    </div>
  );
}

export default function RoiCalculator() {
  const [inputs, setInputs] = useState(ROI_DEFAULTS);
  const result = calculateRoi(inputs);

  useEffect(() => updateCalculatorMetadata(), []);

  const setInput = (key) => (value) => {
    setInputs((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <a href="/" className="text-xl font-black tracking-tight text-[#0c4a3b]" aria-label="DSS Pro pradžia">
            DSS<span className="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-sm font-bold text-emerald-800">Pro</span>
          </a>
          <nav aria-label="Pagrindinė navigacija" className="flex items-center gap-5 text-sm font-semibold text-slate-600">
            <a href="/kainos" className="transition hover:text-emerald-800">Kainos</a>
            <a href="/" className="transition hover:text-emerald-800">Į DSS Pro svetainę</a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
        <a href="/" className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950">
          <ArrowLeft size={16} /> Į pradžią
        </a>
        <div className="mb-8 max-w-3xl">
          <p className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-800">
            <Calculator size={16} aria-hidden="true" /> Nemokama skaičiuoklė
          </p>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">
            DSS Pro investicijų grąžos (ROI) skaičiuoklė
          </h1>
          <p className="mt-4 text-lg leading-8 text-slate-600">
            Įvertinkite, kiek administracinio laiko ir jo piniginės vertės per metus galėtų sutaupyti jūsų įmonė,
            DSS dokumentus ir parašus tvarkydama skaitmeniniu būdu.
          </p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
          <section aria-labelledby="roi-inputs-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <h2 id="roi-inputs-heading" className="text-xl font-bold tracking-tight text-slate-950">Jūsų įmonės duomenys</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Keiskite slankiklius ir rezultatai persiskaičiuos iškart.</p>

            <div className="mt-7 space-y-7">
              <RangeInput
                id="roi-employees"
                label="Darbuotojų skaičius įmonėje"
                value={inputs.employees}
                min={1}
                max={200}
                unit="darbuotojų"
                onChange={setInput('employees')}
              />
              <RangeInput
                id="roi-turnover"
                label="Metinė darbuotojų kaita"
                value={inputs.annualTurnoverPercent}
                min={0}
                max={100}
                unit="%"
                onChange={setInput('annualTurnoverPercent')}
              />
              <RangeInput
                id="roi-documents"
                label="Dokumentų ir instruktažų, kuriuos pasirašo vienas darbuotojas per metus"
                value={inputs.documentsPerEmployee}
                min={1}
                max={15}
                unit="per metus"
                onChange={setInput('documentsPerEmployee')}
              />
              <RangeInput
                id="roi-hourly-rate"
                label="DSS specialisto ar administratoriaus valandinis įkainis"
                value={inputs.hourlyRate}
                min={10}
                max={60}
                unit="/ val."
                formatValue={formatCurrency}
                onChange={setInput('hourlyRate')}
              />
            </div>

            <details className="mt-8 rounded-xl border border-slate-200 bg-slate-50">
              <summary className="cursor-pointer px-4 py-4 text-sm font-bold text-slate-800 marker:text-emerald-700">
                Išplėstiniai nustatymai
              </summary>
              <div className="space-y-7 border-t border-slate-200 px-4 py-5">
                <p className="text-sm leading-6 text-slate-600">
                  Nurodykite, kiek administratoriaus laiko vidutiniškai užima vieno dokumento pasirašymo procesas.
                </p>
                <RangeInput
                  id="roi-paper-minutes"
                  label="Popierinis procesas: surasti darbuotoją, atspausdinti, surinkti parašą ir susegti"
                  value={inputs.paperMinutes}
                  min={1}
                  max={60}
                  unit="min."
                  onChange={setInput('paperMinutes')}
                />
                <RangeInput
                  id="roi-dsspro-minutes"
                  label="Skaitmeninis procesas su DSS Pro"
                  value={inputs.dssProMinutes}
                  min={0}
                  max={30}
                  unit="min."
                  onChange={setInput('dssProMinutes')}
                />
              </div>
            </details>
          </section>

          <aside aria-labelledby="roi-results-heading" className="space-y-4 lg:sticky lg:top-6">
            <section aria-live="polite" className="rounded-2xl bg-[#0c4a3b] p-6 text-white shadow-lg shadow-emerald-950/10 sm:p-8">
              <p className="text-sm font-bold uppercase tracking-wider text-emerald-200">Metinis įvertis</p>
              <h2 id="roi-results-heading" className="mt-3 text-2xl font-bold tracking-tight">Potencialus grynasis rezultatas</h2>
              <p className="mt-5 text-4xl font-black tracking-tight tabular-nums sm:text-5xl">
                {formatCurrency(result.netAnnualValue)}
              </p>
              <p className="mt-2 text-sm text-emerald-100">per metus po DSS Pro plano kainos</p>
              <div className="mt-6 flex items-end justify-between gap-4 border-t border-white/20 pt-5">
                <span className="text-sm text-emerald-100">Apskaičiuota ROI grąža</span>
                <strong className="text-2xl tabular-nums">{PERCENT_FORMAT.format(result.roiPercent)} %</strong>
              </div>
              <p className="mt-4 text-xs leading-5 text-emerald-100/90">
                ROI = (sutaupyto administracinio laiko vertė − metinė plano kaina) ÷ metinė plano kaina.
              </p>
              <a
                href={`/?plan=${encodeURIComponent(result.plan.code)}#kainos`}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#20e090] px-4 py-3.5 text-sm font-black text-[#0c4a3b] shadow-md transition hover:bg-[#1bc880] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c4a3b]"
              >
                Išbandyti pasirinktą planą <ArrowRight size={17} aria-hidden="true" />
              </a>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-700" size={20} aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-slate-700">Galima sutaupyti administracinio laiko</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{formatNumber(result.savedHours)} val. / metus</p>
                </div>
              </div>
              <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Apytikris pasirašymų skaičius</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">{formatNumber(Math.round(result.annualDocuments))}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Sutaupyto laiko vertė</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">{formatCurrency(result.laborValue)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Pasirinktas planas</dt>
                  <dd className="text-right font-semibold text-slate-900">{result.plan.name}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Plano kaina per metus</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">{formatCurrency(result.annualSubscriptionCost)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-slate-100 pt-3">
                  <dt className="text-slate-600">Plano kaina per mėnesį</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">{formatCurrency(result.plan.monthlyPrice)}</dd>
                </div>
              </dl>
            </section>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950">
              Tai orientacinis skaičiavimas, ne finansinė garantija. Jis įvertina tik administracinio laiko vertę ir nurodyto plano kainą;
              neįtraukia kitų galimų išlaidų ar sutaupymų. Faktinis rezultatas priklauso nuo jūsų procesų ir prielaidų.
            </div>
          </aside>
        </div>

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold text-slate-950">Kaip skaičiuojamas įvertis?</h2>
          <p className="mt-3 max-w-4xl text-sm leading-7 text-slate-600">
            Metinis pasirašymų kiekis apskaičiuojamas pagal darbuotojų skaičių, metinę kaitą ir vienam darbuotojui tenkančių
            dokumentų kiekį. Sutaupytas laikas yra pasirašymų skaičius, padaugintas iš popierinio ir skaitmeninio proceso
            trukmės skirtumo. Jo piniginė vertė apskaičiuojama pagal jūsų nurodytą valandinį įkainį, o metinė plano kaina
            atimama apskaičiuojant grynąjį rezultatą ir ROI.
          </p>
          <a href="/kainos" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-emerald-800 hover:text-emerald-950">
            Peržiūrėti DSS Pro planus <ArrowRight size={16} />
          </a>
        </section>

        <section className="mt-6">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">DSS Pro vertė – ne tik sutaupytos valandos</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            Skaičiuoklė įvertina tik laiką ir plano kainą. Kasdienėje veikloje svarbu ir tai, kad DSS dokumentus būtų paprasčiau tvarkyti, rasti ir pateikti.
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-950">DSS dokumentai vienoje vietoje</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Elektroniniai žurnalai ir instruktažų įrašai padeda palaikyti aiškesnę dokumentų tvarką.</p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-950">Greitesnė dokumentų paieška</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Kai įrašai tvarkomi sistemoje, atsakingiems asmenims paprasčiau juos rasti ir peržiūrėti.</p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-950">Skaitmeniniai pasirašymai</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">PIN patvirtinimai ir dokumentų atsisiuntimas PDF formatu leidžia sumažinti popierinių veiksmų kiekį.</p>
            </article>
          </div>
        </section>

        <aside className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 sm:p-8">
          <h2 className="text-xl font-bold text-emerald-950">Galima papildoma nauda, kurios ROI skaičiuoklė neįtraukia</h2>
          <p className="mt-3 text-sm leading-7 text-emerald-950/85">
            Tvarkingi dokumentai ir greitesnė prieiga prie įrašų gali padėti įmonei geriau pasiruošti patikrinimui.
            Jei tinkamai suvaldytas procesas padėtų išvengti kelių šimtų eurų baudos ar kitos papildomos išlaidos,
            tokia suma galėtų kompensuoti dalį, o priklausomai nuo pasirinkto plano – ir visą metinę prenumeratą.
            Tai tik galimas scenarijus: skaičiuoklė baudų neprognozuoja, o DSS Pro negarantuoja, kad bauda nebus paskirta.
            Už reikalavimų vykdymą ir dokumentų atitiktį atsako darbdavys.
          </p>
        </aside>
      </main>

      <footer className="border-t border-slate-200 bg-white px-5 py-6 text-center text-xs text-slate-500">
        <nav aria-label="Poraštės nuorodos" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          <a href="/apie-mus" className="font-semibold text-emerald-800 hover:text-emerald-950">Apie DSS Pro</a>
          <a href="/tinklarastis" className="font-semibold text-emerald-800 hover:text-emerald-950">Tinklaraštis</a>
          <a href="/roi-skaiciuokle" className="font-semibold text-emerald-800 hover:text-emerald-950">ROI skaičiuoklė</a>
          <a href="/kontaktai" className="font-semibold text-emerald-800 hover:text-emerald-950">Kontaktai</a>
        </nav>
        <p className="mt-3">Skaičiavimas yra orientacinis ir nepakeičia individualaus įmonės procesų vertinimo.</p>
      </footer>
    </div>
  );
}
