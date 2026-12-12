CREATE OR REPLACE FUNCTION public.get_business_dashboard_analytics(p_business_id uuid, p_days integer)
 RETURNS TABLE(day date, revenue numeric, transaction_count bigint, average_transaction numeric, customer_count bigint, member_count bigint, low_stock_count bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_user uuid:=auth.uid(); v_type text; v_tz text; v_today date; v_from timestamptz; v_until timestamptz;
  v_financial_access boolean;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not private.is_business_member(p_business_id) then raise exception 'Workspace access required' using errcode='42501'; end if;
  if p_days not in (7,30,90) then raise exception 'Choose 7, 30, or 90 days' using errcode='22023'; end if;
  select workspace_type,timezone into v_type,v_tz from public.businesses where id=p_business_id;
  if not found then raise exception 'Workspace not found' using errcode='P0002'; end if;
  v_financial_access:=private.has_business_role(p_business_id,array['owner','admin','manager']::text[]);
  v_today:=(now() at time zone v_tz)::date;
  v_from:=((v_today-(p_days-1))::timestamp at time zone v_tz);
  v_until:=((v_today+1)::timestamp at time zone v_tz);
  return query
  with day_list as (
    select (v_today-(p_days-1)+g.n)::date as day from generate_series(0,p_days-1) g(n)
  ),
  rev as (
    select (s.created_at at time zone v_tz)::date as day,sum(s.total)::numeric as amount,count(*)::bigint as tx
      from public.retail_sales s where v_type='small_retail' and s.business_id=p_business_id
      and (v_financial_access or s.sold_by=v_user) and s.created_at>=v_from and s.created_at<v_until group by 1
    union all
    select (p.paid_at at time zone v_tz)::date as day,sum(p.amount)::numeric as amount,count(*)::bigint as tx
      from public.payments p where v_type<>'small_retail' and v_financial_access and p.business_id=p_business_id
      and p.status='confirmed' and p.paid_at>=v_from and p.paid_at<v_until group by 1
  ),
  totals as (
    select d.day,coalesce(sum(r.amount),0)::numeric as amount,coalesce(sum(r.tx),0)::bigint as tx
      from day_list d left join rev r on r.day=d.day group by d.day
  )
  select t.day,t.amount,t.tx,case when t.tx>0 then round(t.amount/t.tx,2) else 0::numeric end,
    (select count(*) from public.customers c where c.business_id=p_business_id),
    (select count(*) from public.business_memberships m where m.business_id=p_business_id),
    case when v_type='small_retail' then (select count(*) from public.retail_products rp where rp.business_id=p_business_id and rp.is_active and rp.track_stock and rp.stock_on_hand<=rp.reorder_level) else 0::bigint end
  from totals t order by t.day;
end;
$function$;
revoke all on function public.get_business_dashboard_analytics(uuid,integer) from public,anon;
grant execute on function public.get_business_dashboard_analytics(uuid,integer) to authenticated;
