insert into public.blog_posts (
  title, slug, excerpt, category, content, seo_title, seo_description, status
) values (
  'Kiek kainuoja darbų saugos sistema mažai įmonei?',
  'kiek-kainuoja-darbu-saugos-sistema',
  'Darbų saugos sistemos kaina mažai įmonei: popieriniai žurnalai, išorinis DSS specialistas ar elektroninė sistema. Skaičiai ir palyginimas iki 20 darbuotojų.',
  'Darbuotojų sauga',
  $$Mažos įmonės vadovas darbų saugą tvarko vienu iš trijų būdų: popieriniais žurnalais, samdydamas išorinį DSS specialistą arba naudodamas elektroninę sistemą. Kiekvienas būdas kainuoja skirtingai — ir ne tik pinigais, bet ir vadovo laiku. Paskaičiuokime įmonei iki 20 darbuotojų.

## 1 būdas: popieriniai žurnalai

Tiesioginė kaina maža — žurnalai ir spausdinimas kainuoja kelis eurus. Brangiausia čia vadovo laikas: surinkti parašus iš darbuotojų skirtinguose objektuose, sekti, kas pasirašė, o kas ne, prisiminti medicininių apžiūrų ir pakartotinių instruktavimų terminus. Vienas praleistas terminas ar nepasirašytas instruktavimas VDI patikrinimo metu kainuoja daugiau nei visa sistema per metus.

## 2 būdas: išorinis DSS specialistas

Išorinis specialistas mažai įmonei paprastai kainuoja nuo 150 €/mėn. ir daugiau, priklausomai nuo darbuotojų skaičiaus ir paslaugų apimties. Tai geras pasirinkimas, jei reikia ne tik dokumentų, bet ir žmogaus, kuris vertina riziką, konsultuoja ir atvyksta į objektą. Tačiau jei specialistas realiai tik kas kelis mėnesius atvyksta sudėti parašų, įmonė moka už paslaugą, kurios didžiąją dalį galėtų atlikti sistema.

## 3 būdas: elektroninė DSS sistema

Elektroninė sistema kainuoja fiksuotą mėnesinį mokestį ir nuima rankinį darbą: [dokumentai priskiriami automatiškai, darbuotojai patvirtina telefone PIN kodu](/darbuotoju-instruktavimas), žurnalai susidaro patys, terminai matomi vienoje vietoje.

[DSS Pro kainos](/kainos): 29,99 €/mėn. įmonei iki 20 darbuotojų, 49,99 € iki 50, 59,99 € iki 75, 129,99 € iki 200. Moka tik įmonės vadovas — darbuotojams ir DSS specialistams nemokama.

## Fiksuota kaina ar mokėjimas už parašą?

Kai kurios sistemos ima mokestį už kiekvieną pasirašytą instruktavimą, pavyzdžiui, apie 0,49 € už parašą. Iš pirmo žvilgsnio tai atrodo pigu, bet paskaičiuokite savo įmonę: 15 darbuotojų, kiekvienas per mėnesį pasirašo vidutiniškai 15 dokumentų — tai 225 pasirašymai, arba apie 110 €/mėn. be PVM. Su fiksuota 29,99 € kaina pasirašymų skaičius nesvarbus — kuo daugiau dokumentų tvarkote, tuo labiau apsimoka.

Lūžio taškas paprastas: jei per mėnesį surenkate daugiau nei maždaug 60 pasirašymų, fiksuota kaina pigesnė.

## Ką rinktis?

- Jei darbuotojų mažai ir dokumentų nedaug, popierius dar gali veikti — kol nepraleidžiate termino.
- Jei reikia žmogaus ekspertizės objekte, samdykite specialistą. Sistemą galima naudoti kartu: specialistas dirba savo darbą, o dokumentai ir parašai tvarkomi elektroniniu būdu.
- Jei didžiausia problema yra parašų rinkimas, terminai ir tvarka, elektroninė sistema atsiperka greičiausiai.

Pabandykite patys: DSS Pro [demo veikia be registracijos](/?demo=1), matysite vadovo ir darbuotojo vaizdą. Kainas rasite [kainų puslapyje](/kainos).

Parengė Mindaugas, išlaikęs VDI egzaminą darbdaviui atstovaujančiam asmeniui.$$,
  'Kiek kainuoja darbų saugos sistema mažai įmonei? | DSS Pro',
  'Darbų saugos sistemos kaina mažai įmonei: popieriniai žurnalai, išorinis DSS specialistas ar elektroninė sistema. Skaičiai ir palyginimas iki 20 darbuotojų.',
  'published'
)
on conflict (slug) do nothing;
