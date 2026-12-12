-- Workspace modes, team titles, retail inventory/sales, and secure profile avatars.
-- Existing workspaces remain in organization mode.

alter table public.businesses
  add column workspace_type text not null default 'organization'
    check (workspace_type in ('small_retail','organization')),
  add column member_label text not null default 'team member'
    check (char_length(btrim(member_label)) between 2 and 40);

alter table public.business_memberships
  add column job_title text not null default 'Team member'
    check (char_length(btrim(job_title)) between 2 and 80);
alter table public.business_invitations
  add column job_title text not null default 'Team member'
    check (char_length(btrim(job_title)) between 2 and 80);

update public.business_memberships set job_title =
  case role when 'owner' then 'Owner' when 'admin' then 'Administrator' when 'manager' then 'Manager' else 'Team member' end
where job_title='Team member';
update public.business_invitations set job_title =
  case role when 'admin' then 'Administrator' when 'manager' then 'Manager' else 'Team member' end
where job_title='Team member';

create or replace function public.create_business_with_settings_v3(
  p_name text, p_currency text, p_country text, p_timezone text, p_business_email text,
  p_workspace_type text, p_member_label text
)
returns table(business_id uuid, slug text, workspace_type text)
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(coalesce(p_name,''));
  v_currency text := upper(btrim(coalesce(p_currency,'')));
  v_country text := upper(btrim(coalesce(p_country,'')));
  v_timezone text := btrim(coalesce(p_timezone,''));
  v_email text := nullif(btrim(coalesce(p_business_email,'')),'');
  v_type text := lower(btrim(coalesce(p_workspace_type,'')));
  v_label text := btrim(coalesce(p_member_label,''));
  v_base text;
  v_slug text;
  v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if char_length(v_name) not between 2 and 120 then raise exception 'Business name must be between 2 and 120 characters' using errcode='22023'; end if;
  if v_currency !~ '^[A-Z]{3}$' then raise exception 'Enter a valid three-letter currency code' using errcode='22023'; end if;
  if v_country !~ '^[A-Z]{2}$' then raise exception 'Enter a valid two-letter country code' using errcode='22023'; end if;
  if not exists(select 1 from pg_catalog.pg_timezone_names where name=v_timezone) then raise exception 'Choose a valid time zone' using errcode='22023'; end if;
  if v_email is not null and (char_length(v_email)>254 or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
    raise exception 'Enter a valid business email address' using errcode='22023';
  end if;
  if v_type not in ('small_retail','organization') then raise exception 'Choose a supported workspace type' using errcode='22023'; end if;
  if char_length(v_label) not between 2 and 40 then raise exception 'Member label must be between 2 and 40 characters' using errcode='22023'; end if;
  v_base := trim(both '-' from regexp_replace(lower(v_name),'[^a-z0-9]+','-','g'));
  if v_base='' then v_base:='business'; end if;
  v_slug := left(v_base,48)||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,8);
  insert into public.businesses(name,slug,owner_id,currency,country,timezone,business_email,workspace_type,member_label)
  values(v_name,v_slug,v_user,v_currency,v_country,v_timezone,v_email,v_type,v_label)
  returning id into v_id;
  insert into public.business_memberships(business_id,user_id,role,job_title)
  values(v_id,v_user,'owner','Owner');
  return query select v_id,v_slug,v_type;
end;
$$;
revoke all on function public.create_business_with_settings_v3(text,text,text,text,text,text,text) from public,anon;
grant execute on function public.create_business_with_settings_v3(text,text,text,text,text,text,text) to authenticated;

create or replace function public.create_business_invitation_v3(p_business_id uuid,p_email text,p_role text,p_job_title text)
returns table(invitation_id uuid,invitation_token text,expires_at timestamptz)
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_user uuid:=auth.uid();
  v_email text:=lower(btrim(coalesce(p_email,'')));
  v_role text:=lower(btrim(coalesce(p_role,'')));
  v_title text:=btrim(coalesce(p_job_title,''));
  v_token text;
  v_id uuid;
  v_exp timestamptz;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not public.has_business_role(p_business_id,array['owner','admin']) then raise exception 'Only owners and admins can invite workspace members' using errcode='42501'; end if;
  if v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or char_length(v_email)>254 then raise exception 'A valid email address is required' using errcode='22023'; end if;
  if v_role not in ('admin','manager','staff') then raise exception 'Choose a valid access level' using errcode='22023'; end if;
  if v_role='admin' and not public.has_business_role(p_business_id,array['owner']) then raise exception 'Only the workspace owner can invite an administrator' using errcode='42501'; end if;
  if char_length(v_title) not between 2 and 80 then raise exception 'Job title must be between 2 and 80 characters' using errcode='22023'; end if;
  v_token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  update public.business_invitations set revoked_at=now()
    where business_id=p_business_id and email=v_email and accepted_at is null and revoked_at is null;
  insert into public.business_invitations(business_id,email,role,job_title,token_hash,invited_by)
  values(p_business_id,v_email,v_role,v_title,encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),v_user)
  returning id,business_invitations.expires_at into v_id,v_exp;
  return query select v_id,v_token,v_exp;
end;
$$;
revoke all on function public.create_business_invitation_v3(uuid,text,text,text) from public,anon;
grant execute on function public.create_business_invitation_v3(uuid,text,text,text) to authenticated;

create or replace function public.accept_business_invitation(p_token text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_user uuid:=auth.uid();
  v_email text:=lower(btrim(coalesce(auth.jwt()->>'email','')));
  v_confirmed timestamptz;
  v_inv public.business_invitations%rowtype;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select email_confirmed_at into v_confirmed from auth.users where id=v_user and lower(btrim(email))=v_email;
  if v_email='' or v_confirmed is null then raise exception 'A verified account email is required to accept this invitation' using errcode='22023'; end if;
  if p_token is null or char_length(p_token)<32 then raise exception 'Invalid invitation token' using errcode='22023'; end if;
  select * into v_inv from public.business_invitations
  where token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex') for update;
  if not found or v_inv.accepted_at is not null or v_inv.revoked_at is not null or v_inv.expires_at<=now() or v_inv.email<>v_email then
    raise exception 'Invitation is invalid, expired, revoked, or belongs to another email address' using errcode='22023';
  end if;
  insert into public.business_memberships(business_id,user_id,role,job_title,invited_by)
  values(v_inv.business_id,v_user,v_inv.role,v_inv.job_title,v_inv.invited_by)
  on conflict(business_id,user_id) do nothing;
  update public.business_invitations set accepted_at=now() where id=v_inv.id;
  return v_inv.business_id;
end;
$$;
revoke all on function public.accept_business_invitation(text) from public,anon;
grant execute on function public.accept_business_invitation(text) to authenticated;

create or replace function public.revoke_business_invitation(p_invitation_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_inv public.business_invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select * into v_inv from public.business_invitations where id=p_invitation_id for update;
  if not found then raise exception 'Invitation not found' using errcode='P0002'; end if;
  if not public.has_business_role(v_inv.business_id,array['owner','admin']) then raise exception 'Only owners and admins can revoke invitations' using errcode='42501'; end if;
  if v_inv.accepted_at is not null then raise exception 'An accepted invitation cannot be revoked' using errcode='22023'; end if;
  update public.business_invitations set revoked_at=coalesce(revoked_at,now()) where id=p_invitation_id;
end;
$$;
revoke all on function public.revoke_business_invitation(uuid) from public,anon;
grant execute on function public.revoke_business_invitation(uuid) to authenticated;

create or replace function public.set_business_member_job_title(p_business_id uuid,p_member_id uuid,p_job_title text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_title text:=btrim(coalesce(p_job_title,''));
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not public.has_business_role(p_business_id,array['owner','admin']) then raise exception 'Only owners and admins can change team job titles' using errcode='42501'; end if;
  if char_length(v_title) not between 2 and 80 then raise exception 'Job title must be between 2 and 80 characters' using errcode='22023'; end if;
  update public.business_memberships set job_title=v_title where business_id=p_business_id and user_id=p_member_id;
  if not found then raise exception 'Team member not found' using errcode='P0002'; end if;
end;
$$;
revoke all on function public.set_business_member_job_title(uuid,uuid,text) from public,anon;
grant execute on function public.set_business_member_job_title(uuid,uuid,text) to authenticated;

create table public.retail_products(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check(char_length(btrim(name)) between 2 and 160),
  sku text check(sku is null or char_length(btrim(sku)) between 1 and 64),
  category text not null default 'General' check(char_length(btrim(category)) between 2 and 80),
  description text,
  unit_price numeric(14,2) not null check(unit_price>=0),
  cost_price numeric(14,2) not null default 0 check(cost_price>=0),
  track_stock boolean not null default true,
  stock_on_hand numeric(14,3) not null default 0 check(stock_on_hand>=0),
  reorder_level numeric(14,3) not null default 0 check(reorder_level>=0),
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,business_id)
);
create unique index retail_products_business_sku_unique on public.retail_products(business_id,upper(sku)) where sku is not null and btrim(sku)<>'';
create index retail_products_business_name_idx on public.retail_products(business_id,name);
create index retail_products_business_stock_idx on public.retail_products(business_id,stock_on_hand) where track_stock and is_active;

create table public.retail_sales(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  sale_number text not null,
  total numeric(14,2) not null check(total>=0),
  payment_method text not null check(payment_method in ('cash','card','bank_transfer','mobile_money','other')),
  sold_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(id,business_id),
  unique(business_id,sale_number)
);
create table public.retail_sale_items(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  sale_id uuid not null,
  product_id uuid not null,
  product_name text not null,
  quantity numeric(14,3) not null check(quantity>0),
  unit_price numeric(14,2) not null check(unit_price>=0),
  line_total numeric(14,2) not null check(line_total>=0),
  created_at timestamptz not null default now(),
  foreign key(sale_id,business_id) references public.retail_sales(id,business_id) on delete cascade,
  foreign key(product_id,business_id) references public.retail_products(id,business_id) on delete restrict
);
create table public.retail_inventory_movements(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  product_id uuid not null,
  sale_id uuid,
  movement_type text not null check(movement_type in ('restock','adjustment','return','sale')),
  quantity_delta numeric(14,3) not null check(quantity_delta<>0),
  note text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(product_id,business_id) references public.retail_products(id,business_id) on delete restrict,
  foreign key(sale_id,business_id) references public.retail_sales(id,business_id) on delete cascade
);
create index retail_sales_business_created_idx on public.retail_sales(business_id,created_at desc);
create index retail_sale_items_business_sale_idx on public.retail_sale_items(business_id,sale_id);
create index retail_sale_items_business_product_idx on public.retail_sale_items(business_id,product_id);
create index retail_movements_business_product_created_idx on public.retail_inventory_movements(business_id,product_id,created_at desc);
create index retail_movements_business_sale_idx on public.retail_inventory_movements(business_id,sale_id) where sale_id is not null;

alter table public.retail_products enable row level security;
alter table public.retail_sales enable row level security;
alter table public.retail_sale_items enable row level security;
alter table public.retail_inventory_movements enable row level security;
revoke all on public.retail_products,public.retail_sales,public.retail_sale_items,public.retail_inventory_movements from public,anon,authenticated;
grant select on public.retail_products,public.retail_sales,public.retail_sale_items,public.retail_inventory_movements to authenticated;

create policy retail_products_select_member on public.retail_products
  for select to authenticated using(private.is_business_member(business_id));
create policy retail_sales_select_manager_or_seller on public.retail_sales
  for select to authenticated using(private.has_business_role(business_id,array['owner','admin','manager']::text[]) or sold_by=(select auth.uid()));
create policy retail_sale_items_select_manager_or_seller on public.retail_sale_items
  for select to authenticated using(exists(select 1 from public.retail_sales s
    where s.id=retail_sale_items.sale_id and s.business_id=retail_sale_items.business_id
    and (private.has_business_role(s.business_id,array['owner','admin','manager']::text[]) or s.sold_by=(select auth.uid()))));
create policy retail_inventory_movements_select_manager_or_creator on public.retail_inventory_movements
  for select to authenticated using(private.has_business_role(business_id,array['owner','admin','manager']::text[]) or created_by=(select auth.uid()));

create or replace function public.create_retail_product(
  p_business_id uuid,p_name text,p_sku text,p_category text,p_description text,p_unit_price numeric,p_cost_price numeric,
  p_stock_on_hand numeric,p_reorder_level numeric,p_track_stock boolean
)
returns uuid language plpgsql security definer set search_path=public,private,pg_temp as $$
declare v_user uuid:=auth.uid(); v_id uuid; v_stock numeric(14,3):=coalesce(p_stock_on_hand,0);
begin
  if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not private.has_business_role(p_business_id,array['owner','admin','manager']::text[]) then raise exception 'Only managers and workspace admins can manage products' using errcode='42501'; end if;
  if not exists(select 1 from public.businesses where id=p_business_id and workspace_type='small_retail') then raise exception 'Products are available in small retail workspaces' using errcode='22023'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 160 or p_category is null or char_length(btrim(p_category)) not between 2 and 80 then raise exception 'Enter a valid product name and category' using errcode='22023'; end if;
  if coalesce(p_unit_price,-1)<0 or coalesce(p_cost_price,-1)<0 or v_stock<0 or coalesce(p_reorder_level,-1)<0 then raise exception 'Price, cost, and stock values cannot be negative' using errcode='22023'; end if;
  insert into public.retail_products(business_id,name,sku,category,description,unit_price,cost_price,stock_on_hand,reorder_level,track_stock,created_by)
  values(p_business_id,btrim(p_name),nullif(upper(btrim(coalesce(p_sku,''))),''),btrim(p_category),nullif(btrim(coalesce(p_description,'')),''),
    p_unit_price,p_cost_price,v_stock,p_reorder_level,coalesce(p_track_stock,true),v_user)
  returning id into v_id;
  if coalesce(p_track_stock,true) and v_stock>0 then
    insert into public.retail_inventory_movements(business_id,product_id,movement_type,quantity_delta,note,created_by)
    values(p_business_id,v_id,'restock',v_stock,'Opening stock',v_user);
  end if;
  return v_id;
end;
$$;
revoke all on function public.create_retail_product(uuid,text,text,text,text,numeric,numeric,numeric,numeric,boolean) from public,anon;
grant execute on function public.create_retail_product(uuid,text,text,text,text,numeric,numeric,numeric,numeric,boolean) to authenticated;

create or replace function public.update_retail_product(
 p_business_id uuid,p_product_id uuid,p_name text,p_sku text,p_category text,p_description text,p_unit_price numeric,p_cost_price numeric,
 p_reorder_level numeric,p_track_stock boolean,p_is_active boolean
)
returns void language plpgsql security definer set search_path=public,private,pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not private.has_business_role(p_business_id,array['owner','admin','manager']::text[]) then raise exception 'Only managers and workspace admins can manage products' using errcode='42501'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 160 or p_category is null or char_length(btrim(p_category)) not between 2 and 80 then raise exception 'Enter a valid product name and category' using errcode='22023'; end if;
  if coalesce(p_unit_price,-1)<0 or coalesce(p_cost_price,-1)<0 or coalesce(p_reorder_level,-1)<0 then raise exception 'Price, cost, and reorder level cannot be negative' using errcode='22023'; end if;
  update public.retail_products set name=btrim(p_name),sku=nullif(upper(btrim(coalesce(p_sku,''))),''),category=btrim(p_category),
    description=nullif(btrim(coalesce(p_description,'')),''),unit_price=p_unit_price,cost_price=p_cost_price,
    reorder_level=p_reorder_level,track_stock=coalesce(p_track_stock,true),is_active=coalesce(p_is_active,true),updated_at=now()
    where business_id=p_business_id and id=p_product_id;
  if not found then raise exception 'Product not found' using errcode='P0002'; end if;
end;
$$;
revoke all on function public.update_retail_product(uuid,uuid,text,text,text,text,numeric,numeric,numeric,boolean,boolean) from public,anon;
grant execute on function public.update_retail_product(uuid,uuid,text,text,text,text,numeric,numeric,numeric,boolean,boolean) to authenticated;

create or replace function public.adjust_retail_stock(p_business_id uuid,p_product_id uuid,p_quantity_delta numeric,p_movement_type text,p_note text)
returns numeric language plpgsql security definer set search_path=public,private,pg_temp as $$
declare v_stock numeric(14,3); v_track boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not private.has_business_role(p_business_id,array['owner','admin','manager']::text[]) then raise exception 'Only managers and workspace admins can adjust stock' using errcode='42501'; end if;
  if p_quantity_delta is null or p_quantity_delta=0 or p_quantity_delta<>round(p_quantity_delta,3) then raise exception 'Enter a non-zero quantity with up to 3 decimal places' using errcode='22023'; end if;
  if p_movement_type not in ('restock','adjustment','return') then raise exception 'Choose a valid stock movement type' using errcode='22023'; end if;
  if p_movement_type in ('restock','return') and p_quantity_delta<0 then raise exception 'Restock and return quantities must be positive' using errcode='22023'; end if;
  select stock_on_hand,track_stock into v_stock,v_track from public.retail_products where business_id=p_business_id and id=p_product_id for update;
  if not found then raise exception 'Product not found' using errcode='P0002'; end if;
  if not v_track then raise exception 'Stock tracking is disabled for this product' using errcode='22023'; end if;
  if v_stock+p_quantity_delta<0 then raise exception 'Stock cannot be reduced below zero' using errcode='22023'; end if;
  update public.retail_products set stock_on_hand=v_stock+p_quantity_delta,updated_at=now() where id=p_product_id and business_id=p_business_id;
  insert into public.retail_inventory_movements(business_id,product_id,movement_type,quantity_delta,note,created_by)
  values(p_business_id,p_product_id,p_movement_type,p_quantity_delta,nullif(btrim(coalesce(p_note,'')),''),auth.uid());
  return v_stock+p_quantity_delta;
end;
$$;
revoke all on function public.adjust_retail_stock(uuid,uuid,numeric,text,text) from public,anon;
grant execute on function public.adjust_retail_stock(uuid,uuid,numeric,text,text) to authenticated;

create or replace function public.complete_retail_sale(p_business_id uuid,p_items jsonb,p_payment_method text)
returns table(sale_id uuid,sale_number text,total numeric)
language plpgsql security definer set search_path=public,private,pg_temp as $$
declare
  v_user uuid:=auth.uid();
  v_expected integer; v_found integer:=0; v_total numeric(14,2):=0;
  v_sale uuid:=gen_random_uuid();
  v_number text:='S-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  v_item record;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not private.has_business_role(p_business_id,array['owner','admin','manager','staff']::text[]) then raise exception 'Workspace access required' using errcode='42501'; end if;
  if not exists(select 1 from public.businesses where id=p_business_id and workspace_type='small_retail') then raise exception 'Checkout is available in small retail workspaces' using errcode='22023'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Add at least one product to checkout' using errcode='22023'; end if;
  if p_payment_method not in ('cash','card','bank_transfer','mobile_money','other') then raise exception 'Choose a valid payment method' using errcode='22023'; end if;
  if exists(select 1 from jsonb_array_elements(p_items) e(item)
    where jsonb_typeof(e.item)<>'object'
      or coalesce(e.item->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(e.item->>'quantity','') !~ '^[0-9]+(\.[0-9]{1,3})?$'
      or coalesce((e.item->>'quantity')::numeric,0)<=0 or coalesce((e.item->>'quantity')::numeric,0)>100000) then
    raise exception 'Each cart item needs a valid product and positive quantity' using errcode='22023';
  end if;
  select count(distinct (e.item->>'product_id')::uuid) into v_expected from jsonb_array_elements(p_items) e(item);
  for v_item in
    select p.id,p.name,p.unit_price,p.track_stock,p.stock_on_hand,q.quantity
    from public.retail_products p join
      (select (e.item->>'product_id')::uuid as product_id,sum((e.item->>'quantity')::numeric)::numeric(14,3) as quantity
       from jsonb_array_elements(p_items) e(item) group by (e.item->>'product_id')::uuid) q on q.product_id=p.id
    where p.business_id=p_business_id and p.is_active order by p.id for update of p
  loop
    v_found:=v_found+1;
    if v_item.track_stock and v_item.stock_on_hand<v_item.quantity then raise exception 'Not enough stock for %',v_item.name using errcode='22023'; end if;
    v_total:=v_total+round(v_item.unit_price*v_item.quantity,2);
  end loop;
  if v_found<>v_expected then raise exception 'A cart product is unavailable in this workspace' using errcode='22023'; end if;
  insert into public.retail_sales(id,business_id,sale_number,total,payment_method,sold_by)
  values(v_sale,p_business_id,v_number,v_total,p_payment_method,v_user);
  for v_item in
    select p.id,p.name,p.unit_price,p.track_stock,q.quantity
    from public.retail_products p join
      (select (e.item->>'product_id')::uuid as product_id,sum((e.item->>'quantity')::numeric)::numeric(14,3) as quantity
       from jsonb_array_elements(p_items) e(item) group by (e.item->>'product_id')::uuid) q on q.product_id=p.id
    where p.business_id=p_business_id and p.is_active order by p.id
  loop
    insert into public.retail_sale_items(business_id,sale_id,product_id,product_name,quantity,unit_price,line_total)
    values(p_business_id,v_sale,v_item.id,v_item.name,v_item.quantity,v_item.unit_price,round(v_item.unit_price*v_item.quantity,2));
    if v_item.track_stock then
      update public.retail_products set stock_on_hand=stock_on_hand-v_item.quantity,updated_at=now() where id=v_item.id and business_id=p_business_id;
      insert into public.retail_inventory_movements(business_id,product_id,sale_id,movement_type,quantity_delta,note,created_by)
      values(p_business_id,v_item.id,v_sale,'sale',-v_item.quantity,'Checkout '||v_number,v_user);
    end if;
  end loop;
  return query select v_sale,v_number,v_total;
exception when invalid_text_representation or numeric_value_out_of_range then
  raise exception 'Each cart item needs a valid product and quantity' using errcode='22023';
end;
$$;
revoke all on function public.complete_retail_sale(uuid,jsonb,text) from public,anon;
grant execute on function public.complete_retail_sale(uuid,jsonb,text) to authenticated;

create or replace function public.get_business_dashboard_analytics(p_business_id uuid,p_days integer)
returns table(day date,revenue numeric,transaction_count bigint,average_transaction numeric,customer_count bigint,member_count bigint,low_stock_count bigint)
language plpgsql security definer set search_path=public,private,pg_temp as $$
declare
  v_type text; v_tz text; v_today date; v_from timestamptz; v_until timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not private.is_business_member(p_business_id) then raise exception 'Workspace access required' using errcode='42501'; end if;
  if p_days not in (7,30,90) then raise exception 'Choose 7, 30, or 90 days' using errcode='22023'; end if;
  select workspace_type,timezone into v_type,v_tz from public.businesses where id=p_business_id;
  if not found then raise exception 'Workspace not found' using errcode='P0002'; end if;
  v_today:=(now() at time zone v_tz)::date;
  v_from:=((v_today-(p_days-1))::timestamp at time zone v_tz);
  v_until:=((v_today+1)::timestamp at time zone v_tz);
  return query
  with day_list as (
    select (v_today-(p_days-1)+g.n)::date as day from generate_series(0,p_days-1) g(n)
  ),
  rev as (
    select (s.created_at at time zone v_tz)::date as day,sum(s.total)::numeric as amount,count(*)::bigint as tx
      from public.retail_sales s where v_type='small_retail' and s.business_id=p_business_id and s.created_at>=v_from and s.created_at<v_until group by 1
    union all
    select (p.paid_at at time zone v_tz)::date as day,sum(p.amount)::numeric as amount,count(*)::bigint as tx
      from public.payments p where v_type<>'small_retail' and p.business_id=p_business_id and p.status='confirmed' and p.paid_at>=v_from and p.paid_at<v_until group by 1
  ),
  totals as (
    select d.day,coalesce(sum(r.amount),0)::numeric as amount,coalesce(sum(r.tx),0)::bigint as tx
      from day_list d left join rev r on r.day=d.day group by d.day
  )
  select t.day,t.amount,t.tx,case when t.tx>0 then round(t.amount/t.tx,2) else 0::numeric end,
    (select count(*) from public.customers c where c.business_id=p_business_id),
    (select count(*) from public.business_memberships m where m.business_id=p_business_id),
    case when v_type='small_retail' then (select count(*) from public.retail_products rp
      where rp.business_id=p_business_id and rp.is_active and rp.track_stock and rp.stock_on_hand<=rp.reorder_level) else 0::bigint end
  from totals t order by t.day;
end;
$$;
revoke all on function public.get_business_dashboard_analytics(uuid,integer) from public,anon;
grant execute on function public.get_business_dashboard_analytics(uuid,integer) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists avatars_select_self_or_colleague on storage.objects;
create policy avatars_select_self_or_colleague on storage.objects for select to authenticated using(
  bucket_id='avatars' and case
    when (storage.foldername(name))[1]=(select auth.uid())::text then true
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.shares_business_with(((storage.foldername(name))[1])::uuid)
    else false end
);
drop policy if exists avatars_insert_self on storage.objects;
create policy avatars_insert_self on storage.objects for insert to authenticated with check(bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists avatars_update_self on storage.objects;
create policy avatars_update_self on storage.objects for update to authenticated
  using(bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text)
  with check(bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists avatars_delete_self on storage.objects;
create policy avatars_delete_self on storage.objects for delete to authenticated using(bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
grant select,insert,update,delete on storage.objects to authenticated;
