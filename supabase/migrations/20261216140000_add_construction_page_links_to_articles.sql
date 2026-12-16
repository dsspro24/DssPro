update public.blog_posts
set content = content || E'\n\n## DSS procesai statybos įmonėms\n\nJei darbuotojai dirba skirtinguose objektuose, peržiūrėkite [darbų saugos sistemą statybos įmonėms](https://www.dsspro.lt/darbu-sauga-statybai) ir įvertinkite, ar jos darbo eiga tinka jūsų komandai.'
where slug in (
  'darbuotoju-saugos-instruktazas-kaip-organizuoti',
  'darbuotoju-instruktavimu-zurnalas-ka-reikia-uzpildyti',
  'darbu-saugos-zurnalai-online-dss-dokumentai-internete',
  'elektroniniai-dss-zurnalai-pin-parasai-vdi-patikrinimas'
)
and position('https://www.dsspro.lt/darbu-sauga-statybai' in content) = 0;
