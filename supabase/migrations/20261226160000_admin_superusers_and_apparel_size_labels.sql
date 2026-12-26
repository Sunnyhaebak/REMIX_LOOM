drop index if exists public.catalog_admins_single_owner_idx;

update public.catalog_admins
set is_owner = true
where is_owner = false;

update public.products
set size_options = '[
  {"label":"30","isAvailable":true},
  {"label":"31","isAvailable":true},
  {"label":"32","isAvailable":true},
  {"label":"33","isAvailable":true},
  {"label":"34","isAvailable":true},
  {"label":"35","isAvailable":true},
  {"label":"36","isAvailable":true}
]'::jsonb
where id = 'wrap-trousers-chocolate'
  and size_options = '[{"label":"Adjustable Wrap Closure (30–36)","isAvailable":true}]'::jsonb;

update public.products
set size_options = '[
  {"label":"S","isAvailable":false},
  {"label":"M","isAvailable":true},
  {"label":"L","isAvailable":false}
]'::jsonb
where id = 'distressed-denim-jacket'
  and size_options = '[{"label":"M","isAvailable":true}]'::jsonb;
