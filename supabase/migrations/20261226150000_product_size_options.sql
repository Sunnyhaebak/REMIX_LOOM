alter table public.products
  add column if not exists size_options jsonb not null default '[]'::jsonb
  check (jsonb_typeof(size_options) = 'array');

update public.products as product
set size_options = coalesce(
  (
    select jsonb_agg(
      jsonb_build_object(
        'label', trim(spec.value ->> 'value'),
        'isAvailable', true
      )
      order by spec.ordinality
    )
    from jsonb_array_elements(coalesce(product.detail_specs, '[]'::jsonb))
      with ordinality as spec(value, ordinality)
    where spec.value ->> 'label' in ('Size', 'Waist')
      and nullif(trim(spec.value ->> 'value'), '') is not null
  ),
  '[]'::jsonb
)
where product.is_apparel
  and product.size_options = '[]'::jsonb;
