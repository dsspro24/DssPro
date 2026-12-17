import { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { supabase } from './lib/supabase.js';
import { createGmailComposeUrl } from './lib/email.js';
import { PRIVACY_POLICY_VERSION } from './lib/legalVersions.js';

const defaultProvider = { provider_name: '', registration_number: '', address: '', contact_email: 'dsspro@inbox.lt', terms_status: 'draft' };

export default function PrivacyPolicy() {
  const [provider, setProvider] = useState(defaultProvider);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase.from('site_legal_settings')
      .select('provider_name, registration_number, address, contact_email, terms_status')
      .eq('id', true)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setLoadError(`Paslaugos teikėjo duomenų įkelti nepavyko: ${error.message}`);
        else if (data) setProvider({ ...defaultProvider, ...data });
      })
      .catch((error) => {
        if (active) setLoadError(`Paslaugos teikėjo duomenų įkelti nepavyko: ${error.message || String(error)}`);
      });
    return () => { active = false; };
  }, []);

  return <div className="min-h-screen bg-white text-slate-900">
    <header className="border-b border-slate-200">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
        <a href="/" className="text-xl font-black text-[#0c4a3b]">DSS Pro</a>
        <nav aria-label="Pagrindinė navigacija" className="flex items-center gap-5 text-sm font-semibold text-slate-600">
          <a href="/kainos" className="hover:text-emerald-800">Kainos</a>
          <a href="/" className="hover:text-emerald-800">Į DSS Pro svetainę</a>
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <a href="/" className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800"><ArrowLeft size={16} />Į pradžią</a>
      <p className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950"><strong>Prieš naudojant šią politiką kaip galutinę, ją būtina patikrinti.</strong> Patvirtinkite paslaugos teikėjo rekvizitus, GA4 paskyros nustatymus ir konkrečius duomenų saugojimo terminus. Teisinį tekstą turėtų peržiūrėti Lietuvos duomenų apsaugos specialistas.</p>
      {loadError && <p role="alert" className="mb-5 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{loadError}</p>}
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><ShieldCheck size={23} /></span>
        <div><p className="text-sm font-bold uppercase tracking-wide text-emerald-800">DSS Pro</p><h1 className="text-3xl font-black tracking-tight sm:text-4xl">Privatumo politika</h1></div>
      </div>
      <p className="mt-4 text-sm text-slate-500">Versija {PRIVACY_POLICY_VERSION} · atnaujinta 2026 m. gruodžio 16 d.</p>

      <article className="mt-8 max-w-none space-y-8 text-base leading-7 text-slate-700">
        <section>
          <h2 className="text-xl font-bold text-slate-950">1. Kas atsako už duomenis</h2>
          <p className="mt-2">DSS Pro paskyros, atsiskaitymo, svetainės naudojimo ir saugumo duomenų valdytojas yra {provider.provider_name || 'šiame puslapyje nurodytinas paslaugos teikėjas'}{provider.registration_number ? ` (įm. / veiklos Nr. ${provider.registration_number})` : ''}{provider.address ? `, adresas ${provider.address}` : ''}. Kontaktai dėl privatumo: <a className="font-semibold text-emerald-800 underline" href={createGmailComposeUrl(provider.contact_email || 'dsspro@inbox.lt')} target="_blank" rel="noopener noreferrer">rašykite el. paštu per Gmail</a>. Įmonės darbuotojų duomenų atžvilgiu įmonė paprastai nustato tvarkymo tikslus ir veikia kaip duomenų valdytoja, o DSS Pro tvarko tuos duomenis įmonės nurodymu kaip duomenų tvarkytojas. Konkretūs vaidmenys priklauso nuo duomenų tvarkymo tikslo ir turi būti nustatyti sutartyse.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">2. Kokius duomenis tvarkome</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6">
            <li><strong>Paskyros ir prisijungimo duomenys:</strong> vardas ir pavardė, el. pašto adresas, paskyros tipas ir būsenos, paskyros identifikatorius, autentifikavimo bei el. pašto patvirtinimo įrašai. Slaptažodį valdo „Supabase Auth“; DSS Pro negali jo matyti įskaitomo teksto forma.</li>
            <li><strong>Pasirašymo patvirtinimai:</strong> keturių skaitmenų PIN kodas priimamas paskyros sukūrimo ar keitimo metu ir saugomas kaip kriptografinė maiša, o ne įskaitomas kodas. PIN nėra slaptažodžio pakaitalas.</li>
            <li><strong>Įmonės ir atsiskaitymo duomenys:</strong> įmonės pavadinimas, įmonės kodas, PVM kodas, atsiskaitymo adresas, vadovo kontaktai, prenumeratos planas, kaina, užsakymo kodas, laikotarpiai, mokėjimo būsena, sąskaitų rekvizitai ir jų momentinės kopijos. Šiuo metu kortelės duomenų DSS Pro nerenka ir kortelių mokėjimų neapdoroja.</li>
            <li><strong>Darbuotojų ir DSS specialistų duomenys, kuriuos pateikia įmonė:</strong> vardas, pavardė, el. paštas, pareigos, darbo sutarties numeris, pakvietimo ir paskyros susiejimo būsena, priskirti dokumentai, užduočių atlikimo būsena, testų atsakymai bei rezultatai, darbuotojo įvesti AAP dydžiai, medicininės pažymos galiojimo pabaigos data ir archyvo įrašai. Kai naudojama atitinkama žurnalo forma, gali būti įrašomas ir asmens kodas. Sistema neskirta diagnozėms ar išsamiems medicininiams dokumentams įkelti; neįveskite jų, jei tai nėra būtina ir teisėta.</li>
            <li><strong>Dokumentai ir parašų įrašai:</strong> instruktavimų, testų, žurnalų, AAP išdavimo ir kitų įmonės pasirinktų dokumentų duomenys; pasirašiusio asmens vardas ar rolė, parašo vaizdas, parašo laikas, dokumento identifikatoriai ir versija. Kai tai numato konkreti funkcija, parašo įraše gali būti saugomas IP adresas.</li>
            <li><strong>Pakvietimai ir pranešimai:</strong> gavėjo vardas, el. paštas, įmonė, kvietimo būsena bei datos; taip pat sistemos laiškų, pvz., paskyros patvirtinimo ir prenumeratos priminimų, siuntimo duomenys.</li>
            <li><strong>Techniniai ir saugumo duomenys:</strong> IP adresas, užklausų laikas, sesijos ir paskyros identifikatoriai, įrenginio bei naršyklės techninė informacija, klaidų ir saugumo įvykių įrašai. Dalis jų gali būti registruojama infrastruktūros paslaugų teikėjų žurnaluose.</li>
            <li><strong>Demonstraciniai duomenys:</strong> be registracijos naudojama demo aplinka gali saugoti fiktyvius arba naudotojo įvestus duomenis šios naršyklės saugykloje. Demo aplinka nėra skirta tikriems darbuotojų ar sveikatos duomenims.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">3. Tikslai ir teisiniai pagrindai</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6">
            <li>Paskyrai sukurti, prisijungimui ir paslaugai teikti – sutarties vykdymas arba veiksmai prieš sudarant sutartį.</li>
            <li>Darbuotojų ir įmonės darbo eigos dokumentams tvarkyti – įmonės, kaip valdytojos, nurodymai; DSS Pro tvarkytojo vaidmenyje duomenų nenaudoja nepriklausomiems tikslams.</li>
            <li>Sąskaitoms, prenumeratoms ir apskaitos įrašams tvarkyti – sutartis ir teisės aktuose nustatytos pareigos.</li>
            <li>Sistemai apsaugoti, sukčiavimui tirti ir paslaugos veikimui palaikyti – teisėtas interesas ir, kai taikoma, teisinė pareiga.</li>
            <li>Privalomų Naudojimo sąlygų sutikimo versijai ir laikui įrodyti – sutarties sudarymo bei teisinių reikalavimų administravimas.</li>
            <li>Pasirenkamai svetainės analitikai – jūsų atskiras sutikimas. Jo atsisakymas neturi riboti pagrindinių paslaugos funkcijų.</li>
            <li>Pasirenkamai reklamos kampanijų analizei per „Meta Pixel“ – jūsų atskiras rinkodaros slapukų sutikimas. Jo atsisakymas neturi riboti pagrindinių paslaugos funkcijų.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">4. „Google Analytics 4“ ir „Meta Pixel“</h2>
          <p className="mt-2">Svetainėje naudojama „Google Analytics 4“ (GA4) žyma, kurios matavimo ID nustatomas aplinkos kintamuoju `VITE_GA_ID`; jei ID nenustatytas, žyma neįkeliama. Prieš įkeliant žymą „Google Consent Mode v2“ nustato analitikos ir reklamos saugyklas kaip „denied“. Puslapio peržiūros įvykiai siunčiami ir iki analitikos sutikimo, tačiau tuo metu „Google“ gauna tik slapukų nenaudojančius sutikimo režimo signalus; analitikos slapukai leidžiami tik sutikus. Reklamos saugyklos šiame kode lieka išjungtos. GA4 įvykiui pateikiamas puslapio pavadinimas, apvalytas puslapio adresas ir nukreipimo puslapio adresas; programos formų duomenys atskirais įvykio parametrais nesiunčiami.</p>
          <p className="mt-2">GA4 gali tvarkyti puslapio adresą, nukreipimo puslapio adresą („referrer“), apsilankymo laiką, puslapių peržiūrų įvykius, apytikslę vietą, naršyklės, operacinės sistemos ir įrenginio charakteristikas bei, gavus sutikimą, pseudoniminius slapukų identifikatorius. Prieš siunčiant puslapio ir nukreipimo adresus „Google“, iš jų pašalinami fragmentai bei jautriais laikomų parametrų pavadinimai, kuriuose yra, pavyzdžiui, `token`, `code`, `password`, `auth`, `secret`, `email` ar `pin`; kiti adreso parametrai gali būti perduodami. „Google“ gali naudoti IP adresą ryšiui ir apytiksliai vietai nustatyti. Konkretūs saugojimo terminai priklauso nuo GA4 paskyros nustatymų ir turi būti patikrinti prieš paskelbiant šią politiką.</p>
          <p className="mt-2">„Meta Pixel“ („Facebook Pixel“) įkeliamas tik tada, kai slapukų lange atskirai sutinkate su rinkodaros slapukais. Sutikus, svetainė siunčia standartinį „PageView“ įvykį reklamos kampanijų veiksmingumui matuoti. Šio įvykio metu „Meta“ gali gauti peržiūrimo puslapio adresą, nukreipimo informaciją, IP adresą, naršyklės ir įrenginio duomenis bei „Meta Pixel“ slapukų identifikatorius, tokius kaip `_fbp` ar `_fbc`, jei jie yra. Šiame kode paskyros ar formų duomenys „Meta“ įvykiui nepateikiami kaip atskiri parametrai; kadangi perduodamas puslapio adresas, jautrių duomenų į URL įtraukti nereikėtų. „Meta“ duomenis tvarko pagal savo privatumo ir slapukų taisykles.</p>
          <p className="mt-2">Rinkodaros sutikimą galite bet kada atšaukti pasirinkę „Slapukų nustatymai“. Atšaukus, pikseliui perduodamas atsisakymas ir pašalinami svetainės srityje esantys `_fbp` bei `_fbc` slapukai, jei jie buvo sukurti. Atšaukimas nekeičia ankstesnio tvarkymo teisėtumo ir nedaro įtakos būtinam prisijungimui.</p>
          <p className="mt-2">Analitikos ir rinkodaros pasirinkimai galioja 6 mėnesius (180 dienų) nuo paskutinio pasirinkimo; terminui pasibaigus vėl paprašysime pasirinkimą atnaujinti. Faktines „Google“ ir „Meta“ žymas, jų konfigūraciją ir saugojimo terminus reikia tikrinti atitinkamose paslaugų paskyrose.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">5. Slapukai ir naršyklės saugykla</h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-slate-50"><tr><th className="p-3">Kategorija</th><th className="p-3">Paskirtis</th><th className="p-3">Pasirinkimas</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                <tr><td className="p-3 font-semibold">Būtini</td><td className="p-3">Prisijungimo sesija, saugumas, paslaugos ir jūsų sutikimo pasirinkimo išsaugojimas. Dalį būsenos programėlė saugo naršyklės vietinėje saugykloje.</td><td className="p-3">Visada aktyvūs</td></tr>
                <tr><td className="p-3 font-semibold">Analitiniai</td><td className="p-3">„Google Analytics 4“; sutikus gali būti naudojami `_ga` ir `_ga_*` slapukai. Iki sutikimo gali būti siunčiami slapukų nenaudojantys sutikimo režimo signalai.</td><td className="p-3">Slapukai tik pasirinkus; pasirinkimas galioja 6 mėn. (180 d.)</td></tr>
                <tr><td className="p-3 font-semibold">Rinkodaros</td><td className="p-3">„Meta Pixel“ („Facebook Pixel“) reklamos kampanijų veiksmingumui matuoti; gali būti naudojami `_fbp` ir `_fbc` slapukai.</td><td className="p-3">Tik pasirinkus; 6 mėn. (180 d.)</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3">Pasirinkimai ir jų pasirinkimo laikas (`savedAt`) saugomi naršyklės `localStorage` rakte `dsspro-cookie-preferences-v1`; tai nėra prisijungimo slapukas. Sutikimas arba atsisakymas galioja 6 mėnesius (180 dienų), skaičiuojant nuo paskutinio pasirinkimo. Terminui pasibaigus analitika išjungiama, o slapukų pasirinkimo langas vėl paprašo pasirinkimą atnaujinti. Prisijungusio paskyros naudotojo pasirinkimo įrašas taip pat saugomas DSS Pro sutikimų žurnale. Anoniminio lankytojo pasirinkimas iki prisijungimo lieka tik jo naršyklėje.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">6. Kam duomenis perduodame</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6">
            <li>„Supabase“ – autentifikavimui, duomenų bazei, failų saugyklai, serverinėms funkcijoms ir paskyros kvietimų, el. pašto patvirtinimo bei slaptažodžio atkūrimo laiškų funkcijoms; konkretus laiškų pristatymo tiekėjas priklauso nuo „Supabase Auth“ projekto nustatymų.</li>
            <li>„Vercel“ – svetainės talpinimui ir techninei infrastruktūrai.</li>
            <li>„Google“ – GA4 puslapio peržiūros ir sutikimo režimo signalams, jei nustatytas matavimo ID; iki analitikos sutikimo signalai siunčiami su išjungta analitikos saugykla.</li>
            <li>„Meta Platforms, Inc.“ („Facebook“) – tik pasirinkus rinkodaros slapukus ir tik „Meta Pixel“ perduodamam „PageView“ įvykiui apdoroti bei reklamos kampanijoms vertinti.</li>
            <li>„Resend“ – prenumeratos pabaigos priminimų laiškams.</li>
          </ul>
          <p className="mt-2">Paslaugų teikėjai tvarko duomenis pagal savo sąlygas ir mūsų nurodymus, kai jie veikia kaip tvarkytojai. Jų infrastruktūra ar pagalba gali būti už Europos ekonominės erdvės ribų; tokiu atveju perdavimas turi būti grindžiamas taikytinais teisės aktais ir tinkamomis apsaugos priemonėmis. Konkrečias regionų ir perdavimo sąlygas reikia tikrinti paslaugų paskyrose bei sutartyse.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">7. Saugojimo trukmė</h2>
          <p className="mt-2">Paskyros duomenys saugomi paskyros ir paslaugos naudojimo laikotarpiu. Įmonės pateiktų darbuotojų ir dokumentų duomenų saugojimo terminą nustato įmonė, kaip valdytoja; pasibaigus paslaugai jie gali likti pagal sutartį, įmonės nurodymus, archyvo funkciją ir teisės aktuose nustatytus terminus. Sąskaitų dokumentai saugomi teisės aktų reikalaujamą laiką. Saugumo žurnalai, atsarginės kopijos ir „Google“ analitikos duomenys saugomi atitinkamo infrastruktūros ar analitikos paslaugų teikėjo ir paskyros nustatytą laiką.</p>
          <p className="mt-2">Naudojimo sąlygų ir slapukų sutikimų žurnalo įrašai saugomi 2 metus nuo įrašymo datos kaip sutikimo fakto, pasirinkimo, versijos ir laiko teisinis įrodymas; pasibaigus šiam terminui įrašai automatiškai ištrinami. Analitikos pasirinkimas naršyklėje galioja 6 mėnesius (180 dienų), po to prašoma pasirinkimą atnaujinti. Kitų kategorijų duomenų saugojimo terminai priklauso nuo jų paskirties, įmonės nurodymų, paslaugų teikėjų nustatymų ir teisės aktų.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">8. Jūsų teisės</h2>
          <p className="mt-2">Priklausomai nuo tvarkymo vaidmens ir taikytinų teisės aktų, galite prašyti susipažinti su savo duomenimis, juos ištaisyti, ištrinti, apriboti jų tvarkymą, nesutikti su tvarkymu, gauti perkeliamus duomenis ar atšaukti sutikimą. Dėl įmonės valdomų darbuotojų duomenų pirmiausia kreipkitės į savo darbdavį. Dėl DSS Pro valdomų paskyros ar analitikos duomenų kreipkitės į aukščiau nurodytą paslaugos teikėją. Taip pat galite pateikti skundą Valstybinei duomenų apsaugos inspekcijai.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">9. Saugumas ir nepilnamečiai</h2>
          <p className="mt-2">Taikomos prieigos kontrolės, autentifikavimo, duomenų bazių RLS ir kitos techninės priemonės, tačiau jokia sistema negali garantuoti absoliutaus saugumo. Įmonė turi suteikti prieigą tik įgaliotiems asmenims ir neįvesti perteklinių duomenų. Paslauga skirta profesiniam naudojimui, o ne vaikų paskyroms ar vaikų duomenims tvarkyti.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-slate-950">10. Politikos pakeitimai ir kontaktai</h2>
          <p className="mt-2">Atnaujinę šią politiką pakeisime versijos datą ir prireikus paprašysime iš naujo pasirinkti analitinius bei rinkodaros slapukus arba patvirtinti atnaujintas Naudojimo sąlygas. Dėl privatumo klausimų <a className="font-semibold text-emerald-800 underline" href={createGmailComposeUrl(provider.contact_email || 'dsspro@inbox.lt')} target="_blank" rel="noopener noreferrer">rašykite el. paštu per Gmail</a>.</p>
          <p className="mt-2">Prieš skelbiant šią redakciją būtina patikrinti paslaugos teikėjo rekvizitus, GA4 ir „Meta Pixel“ nustatymus, duomenų saugojimo terminus bei gauti teisinę peržiūrą. Šis tekstas aprašo šiame kode nustatytą duomenų tvarkymą, bet savaime nėra teisinė konsultacija.</p>
        </section>
      </article>
    </main>
    <footer className="border-t border-slate-200 bg-slate-50 px-5 py-6 text-center text-xs text-slate-500">
      <nav aria-label="Poraštės nuorodos" className="flex flex-wrap justify-center gap-x-5 gap-y-2"><a href="/apie-mus" className="font-semibold text-emerald-800">Apie mus</a><a href="/kontaktai" className="font-semibold text-emerald-800">Kontaktai</a><a href="/naudojimo-salygos" className="font-semibold text-emerald-800">Naudojimo sąlygos</a><a href="/privatumo-politika" className="font-semibold text-emerald-800">Privatumo politika</a><button type="button" className="font-semibold text-emerald-800" onClick={() => window.dispatchEvent(new Event('dsspro:open-cookie-settings'))}>Slapukų nustatymai</button></nav>
      <p className="mt-2">© 2026 DSS Pro</p>
    </footer>
  </div>;
}
