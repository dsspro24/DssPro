update public.blog_posts
set content = replace(
  content,
  'Parengė Mindaugas, išlaikęs VDI egzaminą darbdaviui atstovaujančiam asmeniui.',
  'Parengė Mindaugas.'
)
where slug = 'kiek-kainuoja-darbu-saugos-sistema';
