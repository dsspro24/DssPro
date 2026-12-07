update public.blog_posts
set content = content || E'\n\n## Įvertinkite dokumentų tvarkymo laiko sąnaudas\n\nNorite apytiksliai įvertinti, kiek laiko ir jo piniginės vertės galėtų sutaupyti skaitmeninis dokumentų pasirašymas? Išbandykite [DSS Pro ROI skaičiuoklę](https://www.dsspro.lt/roi-skaiciuokle) ir pritaikykite skaičiavimą savo įmonės darbuotojų skaičiui bei procesams.'
where slug in (
  'darbu-saugos-zurnalai-online-dss-dokumentai-internete',
  'elektroniniai-dss-zurnalai-pin-parasai-vdi-patikrinimas',
  'gaisrine-sauga-imoneje-darbdavio-pareigos'
)
and position('https://www.dsspro.lt/roi-skaiciuokle' in content) = 0;
