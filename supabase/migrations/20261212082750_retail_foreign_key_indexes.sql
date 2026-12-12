-- Add indexes for retail foreign keys flagged by Supabase's performance advisor.
create index if not exists retail_inventory_movements_created_by_fk_idx
  on public.retail_inventory_movements(created_by);
create index if not exists retail_inventory_movements_product_business_fk_idx
  on public.retail_inventory_movements(product_id,business_id);
create index if not exists retail_inventory_movements_sale_business_fk_idx
  on public.retail_inventory_movements(sale_id,business_id);
create index if not exists retail_products_created_by_fk_idx
  on public.retail_products(created_by);
create index if not exists retail_sale_items_product_business_fk_idx
  on public.retail_sale_items(product_id,business_id);
create index if not exists retail_sale_items_sale_business_fk_idx
  on public.retail_sale_items(sale_id,business_id);
create index if not exists retail_sales_sold_by_fk_idx
  on public.retail_sales(sold_by);