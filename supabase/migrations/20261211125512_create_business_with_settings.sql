create function public.create_business_with_settings(
  p_name text,
  p_currency text,
  p_country text,
  p_timezone text,
  p_business_email text
)
returns table(business_id uuid, slug text)
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_currency text := upper(btrim(coalesce(p_currency, '')));
  v_country text := upper(btrim(coalesce(p_country, '')));
  v_timezone text := btrim(coalesce(p_timezone, ''));
  v_business_email text := nullif(btrim(coalesce(p_business_email, '')), '');
  v_base_slug text;
  v_slug text;
  v_business_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Business name must be between 2 and 120 characters' using errcode = '22023';
  end if;
  if v_currency !~ '^[A-Z]{3}$' then
    raise exception 'Enter a valid three-letter currency code, such as USD or NGN' using errcode = '22023';
  end if;
  if v_country !~ '^[A-Z]{2}$' then
    raise exception 'Enter a valid two-letter country code, such as US or NG' using errcode = '22023';
  end if;
  if char_length(v_timezone) < 1 or char_length(v_timezone) > 100
    or not exists (
      select 1 from pg_catalog.pg_timezone_names as tz where tz.name = v_timezone
    )
  then
    raise exception 'Choose a valid time zone, such as Africa/Lagos or UTC' using errcode = '22023';
  end if;
  if v_business_email is not null and (
    char_length(v_business_email) > 254
    or v_business_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ) then
    raise exception 'Enter a valid business email address' using errcode = '22023';
  end if;

  v_base_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  if v_base_slug = '' then
    v_base_slug := 'business';
  end if;
  v_slug := left(v_base_slug, 48) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  insert into public.businesses (name, slug, owner_id, currency, country, timezone, business_email)
  values (v_name, v_slug, v_user_id, v_currency, v_country, v_timezone, v_business_email)
  returning id into v_business_id;

  insert into public.business_memberships (business_id, user_id, role)
  values (v_business_id, v_user_id, 'owner');

  return query select v_business_id, v_slug;
end;
$function$;

revoke all on function public.create_business_with_settings(text, text, text, text, text) from public, anon;
grant execute on function public.create_business_with_settings(text, text, text, text, text) to authenticated;
