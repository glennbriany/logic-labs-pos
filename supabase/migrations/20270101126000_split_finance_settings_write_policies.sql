-- Keep settings readable by Finance roles while restricting writes to Owner and Manager.
-- Separate write policies avoid a duplicate permissive SELECT policy.

drop policy if exists "finance settings write" on public.shop_finance_settings;

create policy "finance settings insert" on public.shop_finance_settings
for insert to authenticated
with check (
  (select public.has_shop_role(shop_id, array['owner','manager']::text[]))
);

create policy "finance settings update" on public.shop_finance_settings
for update to authenticated
using (
  (select public.has_shop_role(shop_id, array['owner','manager']::text[]))
)
with check (
  (select public.has_shop_role(shop_id, array['owner','manager']::text[]))
);

create policy "finance settings delete" on public.shop_finance_settings
for delete to authenticated
using (
  (select public.has_shop_role(shop_id, array['owner','manager']::text[]))
);
