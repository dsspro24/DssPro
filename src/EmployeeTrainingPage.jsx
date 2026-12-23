export default function EmployeeTrainingPage() {
  return <div className="min-h-screen bg-white text-slate-900">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a href="/" className="text-xl font-black tracking-tight text-[#0c4a3b]" aria-label="DSS Pro pradžia">DSS<span className="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-sm font-bold text-emerald-800">Pro</span></a>
        <nav aria-label="Pagrindinė navigacija" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
          <a href="/kainos" className="hover:text-emerald-800">Kainos</a>
          <a href="/roi-skaiciuokle" className="hover:text-emerald-800">ROI skaičiuoklė</a>
          <a href="/tinklarastis" className="hover:text-emerald-800">Tinklaraštis</a>
        </nav>
      </div>
    </header>
    <main>
      <section className="bg-[#f2f8f5]">
        <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-emerald-700">DSS Pro darbuotojų instruktavimas</p>
          <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">Darbuotojų instruktavimas internetu</h1>
          <p className="mt-5 text-base leading-8 text-slate-700">Darbuotojų instruktavimas neturi reikšti popierinių žurnalų, parašų rinkimo po objektus ir klausimo „ar tas jau pasirašė?“. DSS Pro sistemoje instruktavimo dokumentai darbuotojui priskiriami automatiškai, o jis juos patvirtina telefone PIN kodu — iš bet kurios vietos, be spausdintuvo ir be susitikimo.</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a href="/?demo=1" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti demo be registracijos</a>
            <a href="/kainos" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Kainos</a>
          </div>
        </div>
      </section>
      <article className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Kaip tai veikia</h2>
        <ol className="mt-6 space-y-5 text-base leading-8 text-slate-700">
          <li><strong>1.</strong> Vadovas prideda darbuotoją. Po vieną arba visus iš karto iš Excel failo. Pasirinkus dokumentų ruošinį, darbuotojui automatiškai priskiriami reikalingi žurnalai, instrukcijos ir testai.</li>
          <li><strong>2.</strong> Darbuotojas gauna kvietimą el. paštu. Susikuria slaptažodį ir 4 skaitmenų PIN kodą. Jokių programėlių diegti nereikia — viskas veikia naršyklėje telefone.</li>
          <li><strong>3.</strong> Darbuotojas perskaito ir patvirtina. Atidaro dokumentą, jei priskirtas testas — pirmiau jį išlaiko, tada patvirtina susipažinimą PIN kodu ir parašu. Įrašas iškart atsiranda žurnale su data ir laiku.</li>
          <li><strong>4.</strong> Vadovas mato viską vienoje vietoje. Kas pasirašė, kas dar ne, kieno dokumentai baigiasi. Jei darbuotojas delsia, vadovas vienu paspaudimu išsiunčia priminimą.</li>
        </ol>
        <h2 className="mt-10 text-2xl font-bold tracking-tight sm:text-3xl">Ką gauna vadovas</h2>
        <ul className="mt-5 list-disc space-y-3 pl-5 text-base leading-8 text-slate-700">
          <li>Jokio parašų medžiojimo. Sistema rodo kiekvieno darbuotojo būseną: pasirašyta, nepradėta, neužbaigta, kvietimo nepriėmė.</li>
          <li>Žurnalai susidaro patys. Instruktavimų įrašai kaupiami elektroniniame žurnale, kurį bet kada galima atsisiųsti PDF formatu — pavyzdžiui, VDI patikrinimui.</li>
          <li>Terminų kontrolė. Matyti, kada baigiasi medicininės apžiūros, pažymėjimai ir pakartotinio instruktavimo terminai.</li>
          <li>35 paruošti šablonai. Instrukcijos, žurnalai, protokolai ir kortelės jau paruošti — nereikia kurti dokumentų nuo nulio.</li>
        </ul>
        <h2 className="mt-10 text-2xl font-bold tracking-tight sm:text-3xl">Kiek tai kainuoja</h2>
        <p className="mt-4 text-base leading-8 text-slate-700">Sistema kainuoja nuo 29,99 €/mėn. įmonei iki 20 darbuotojų. Moka tik įmonės vadovas — darbuotojams ir DSS specialistams nemokama. Kaina fiksuota, nepriklauso nuo pasirašymų skaičiaus. <a href="/kainos" className="font-semibold text-emerald-800 underline hover:text-emerald-950">Peržiūrėkite visas kainas</a>.</p>
        <h2 className="mt-10 text-2xl font-bold tracking-tight sm:text-3xl">Dažni klausimai</h2>
        <div className="mt-5 divide-y divide-slate-200 border-y border-slate-200">
          <details className="group py-5"><summary className="cursor-pointer font-semibold text-slate-900">Ar darbuotojui reikia diegti programėlę?</summary><p className="mt-3 text-base leading-8 text-slate-700">Ne. Viskas veikia telefono naršyklėje, darbuotojas prisijungia per kvietimo nuorodą.</p></details>
          <details className="group py-5"><summary className="cursor-pointer font-semibold text-slate-900">Ar PIN patvirtinimas tinka VDI patikrinimui?</summary><p className="mt-3 text-base leading-8 text-slate-700">PIN yra vidinis susipažinimo patvirtinimas su data, laiku ir parašu. Įmonė turi tvarkingą elektroninį žurnalą, kurį galima pateikti PDF formatu. Tai nėra kvalifikuotas elektroninis parašas. Plačiau: <a href="/tinklarastis/elektroniniai-dss-zurnalai-pin-parasai-vdi-patikrinimas" className="font-semibold text-emerald-800 underline">elektroniniai DSS žurnalai ir PIN parašai per VDI patikrinimą</a>.</p></details>
          <details className="group py-5"><summary className="cursor-pointer font-semibold text-slate-900">Kiek užtrunka pradėti?</summary><p className="mt-3 text-base leading-8 text-slate-700">Darbuotojus galima <a href="/tinklarastis/kaip-perkelti-darbuotojus-i-elektronine-dss-sistema" className="font-semibold text-emerald-800 underline">įkelti iš Excel failo per kelias minutes</a>. Pasirinkus ruošinį, dokumentai priskiriami automatiškai ir kvietimai išsiunčiami iš karto.</p></details>
          <details className="group py-5"><summary className="cursor-pointer font-semibold text-slate-900">Kas, jei darbuotojas nepasirašo?</summary><p className="mt-3 text-base leading-8 text-slate-700">Vadovas mato tai būsenų sąraše ir gali išsiųsti priminimą vienu paspaudimu.</p></details>
        </div>
        <p className="mt-10 text-base leading-8 text-slate-700">Pabandykite patys — demo veikia be registracijos, matysite vadovo ir darbuotojo vaizdą.</p>
        <p className="mt-5 text-sm leading-6 text-slate-500">Parengė Mindaugas, išlaikęs VDI egzaminą darbdaviui atstovaujančiam asmeniui.</p>
      </article>
      <section className="bg-slate-50 px-5 py-12 text-center sm:px-8 sm:py-16">
        <p className="text-sm font-bold text-emerald-800">Dirbate statybų ar remonto įmonėje?</p>
        <h2 className="mt-2 text-2xl font-bold"><a href="/darbu-sauga-statybai" className="hover:text-emerald-800">Žiūrėkite darbuotojų saugos sprendimą statybų ir remonto įmonėms</a></h2>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="/?demo=1" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Išbandyti demo be registracijos</a>
          <a href="/kainos" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:border-emerald-700">Peržiūrėti kainas</a>
        </div>
      </section>
    </main>
    <footer className="border-t border-slate-200 bg-slate-50 px-5 py-6 text-center text-xs text-slate-500">
      <nav aria-label="Poraštės nuorodos" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
        <a href="/" className="font-semibold text-emerald-800">DSS Pro pradžia</a>
        <a href="/kainos" className="font-semibold text-emerald-800">Kainos</a>
        <a href="/darbuotoju-instruktavimas" className="font-semibold text-emerald-800">Darbuotojų instruktavimas</a>
        <a href="/tinklarastis" className="font-semibold text-emerald-800">Tinklaraštis</a>
      </nav>
    </footer>
  </div>;
}
