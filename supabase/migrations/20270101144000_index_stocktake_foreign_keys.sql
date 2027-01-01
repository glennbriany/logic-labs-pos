-- Index the foreign keys introduced for the stock-taking module.
create index if not exists inventory_stocktakes_created_by_idx
  on public.inventory_stocktakes(created_by);
create index if not exists inventory_stocktakes_submitted_by_idx
  on public.inventory_stocktakes(submitted_by);
create index if not exists inventory_stocktakes_reviewed_by_idx
  on public.inventory_stocktakes(reviewed_by);

create index if not exists inventory_stocktake_items_stocktake_id_idx
  on public.inventory_stocktake_items(stocktake_id);
create index if not exists inventory_stocktake_items_product_id_idx
  on public.inventory_stocktake_items(product_id);
create index if not exists inventory_stocktake_items_inventory_unit_id_idx
  on public.inventory_stocktake_items(inventory_unit_id);
