export const constructionSafetyPage = {
  path: '/darbu-sauga-statybai',
  title: 'Darbų saugos sistema statybos įmonėms | DSS Pro',
  description: 'Elektroniniai darbų saugos žurnalai ir darbuotojų instruktavimas statybos įmonėms. Darbuotojų importas iš Excel, parašai PIN kodu telefone, fiksuota kaina nuo 29,99 €/mėn.',
  heading: 'Darbų saugos sistema statybos įmonėms',
  image: '/courses/darbu-sauga-statybai.webp',
  problems: [
    'Popieriniai žurnalai lieka viename objekte, o darbuotojai ir darbai vyksta skirtingose vietose.',
    'Instruktavimai gali vėluoti, o vadovui ne visada paprasta greitai rasti, kas susipažino ir pasirašė.',
    'Kai įrašai laikomi skirtinguose segtuvuose ir failuose, sunkiau sekti dokumentų būsenas bei terminus.',
  ],
  steps: [
    {
      title: 'Įkelkite darbuotojų sąrašą',
      description: 'Importuokite darbuotojus iš CSV arba Excel (XLSX) failo ir peržiūrėkite duomenis prieš patvirtindami importą.',
    },
    {
      title: 'Išsiųskite kvietimus',
      description: 'Sistema išsiunčia kvietimus darbuotojų nurodytais el. pašto adresais.',
    },
    {
      title: 'Darbuotojai peržiūri ir pasirašo',
      description: 'Darbuotojai telefone atsidaro jiems priskirtus dokumentus ir patvirtina juos savo PIN kodu.',
    },
    {
      title: 'Stebėkite eigą vienoje vietoje',
      description: 'Vadovas mato, kas priėmė kvietimą, kas pasirašė dokumentus ir kurioms užduotims dar reikia dėmesio.',
    },
  ],
  included: [
    {
      title: 'Darbuotojų dokumentų ruošiniai',
      description: 'Vadovas gali susikurti „Statybininkas“ ruošinį ir jame parinkti darbuotojui reikalingus dokumentus.',
    },
    {
      title: 'Instruktavimo žurnalai',
      description: 'Tvarkykite darbuotojų instruktavimo įrašus, supažindinimus ir jų pasirašymo būsenas.',
    },
    {
      title: 'AAP išdavimo kortelės',
      description: 'Fiksuokite darbuotojams išduotas asmenines apsaugos priemones ir jų patvirtinimus.',
    },
    {
      title: 'Testai ir protokolai',
      description: 'Priskirkite darbuotojams žinių patikrinimus ir tvarkykite susijusius protokolus.',
    },
    {
      title: 'Terminų ir būsenų stebėjimas',
      description: 'Vadovui rodomas sistemos pranešimas likus 14 dienų iki medicininio pažymėjimo galiojimo pabaigos; instruktavimų būsenas galima stebėti sistemoje.',
    },
    {
      title: 'PDF dokumentai',
      description: 'Peržiūrėkite ir atsisiųskite sistemoje paruoštus dokumentus PDF formatu.',
    },
  ],
  faqs: [
    {
      question: 'Ar DSS Pro tinka mažai statybos ar remonto įmonei?',
      answer: 'Taip. Planas iki 20 darbuotojų skirtas mažoms komandoms, o dokumentų ir užduočių būsenas vadovas gali matyti vienoje darbo vietoje.',
    },
    {
      question: 'Ar darbuotojams reikia įdiegti programėlę?',
      answer: 'Ne. Darbuotojai gali atsidaryti kvietimą ir dokumentus telefono naršyklėje; atskiros programėlės diegti nereikia.',
    },
    {
      question: 'Ar galiu importuoti darbuotojus iš Excel?',
      answer: 'Taip. Palaikomi CSV ir XLSX failai; viename faile gali būti iki 500 darbuotojų, o failas turi neviršyti 2 MB.',
    },
    {
      question: 'Kas nutinka pasibaigus prenumeratai?',
      answer: 'Pasibaigus mokamai prenumeratai taikomas iki 2 mėnesių peržiūros laikotarpis, per kurį galima peržiūrėti duomenis ir atsisiųsti PDF. Tuo laikotarpiu darbuotojų pridėti negalima; jam pasibaigus darbo vietos prieiga užrakinama.',
    },
  ],
  articles: [
    {
      title: 'Darbuotojų saugos instruktažas: kaip jį organizuoti nuosekliai',
      href: '/tinklarastis/darbuotoju-saugos-instruktazas-kaip-organizuoti',
    },
    {
      title: 'Darbuotojų instruktavimų žurnalas: kas turi būti užpildyta',
      href: '/tinklarastis/darbuotoju-instruktavimu-zurnalas-ka-reikia-uzpildyti',
    },
    {
      title: 'Darbų saugos žurnalai online: kaip tvarkyti DSS dokumentus internete',
      href: '/tinklarastis/darbu-saugos-zurnalai-online-dss-dokumentai-internete',
    },
    {
      title: 'Ar elektroniniai DSS žurnalai ir PIN parašai galioja per VDI patikrinimą?',
      href: '/tinklarastis/elektroniniai-dss-zurnalai-pin-parasai-vdi-patikrinimas',
    },
  ],
};
