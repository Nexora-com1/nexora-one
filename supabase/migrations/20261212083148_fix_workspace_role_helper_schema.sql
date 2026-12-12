CREATE OR REPLACE FUNCTION public.create_business_invitation_v3(p_business_id uuid, p_email text, p_role text, p_job_title text)
 RETURNS TABLE(invitation_id uuid, invitation_token text, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  if not private.has_business_role(p_business_id,array['owner','admin']) then raise exception 'Only owners and admins can invite workspace members' using errcode='42501'; end if;
  if v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or char_length(v_email)>254 then raise exception 'A valid email address is required' using errcode='22023'; end if;
  if v_role not in ('admin','manager','staff') then raise exception 'Choose a valid access level' using errcode='22023'; end if;
  if v_role='admin' and not private.has_business_role(p_business_id,array['owner']) then raise exception 'Only the workspace owner can invite an administrator' using errcode='42501'; end if;
  if char_length(v_title) not between 2 and 80 then raise exception 'Job title must be between 2 and 80 characters' using errcode='22023'; end if;
  v_token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  update public.business_invitations set revoked_at=now()
    where business_id=p_business_id and email=v_email and accepted_at is null and revoked_at is null;
  insert into public.business_invitations(business_id,email,role,job_title,token_hash,invited_by)
  values(p_business_id,v_email,v_role,v_title,encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),v_user)
  returning id,business_invitations.expires_at into v_id,v_exp;
  return query select v_id,v_token,v_exp;
end;
$function$;

revoke all on function public.create_business_invitation_v3(uuid,text,text,text) from public,anon;
grant execute on function public.create_business_invitation_v3(uuid,text,text,text) to authenticated;

CREATE OR REPLACE FUNCTION public.revoke_business_invitation(p_invitation_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_inv public.business_invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select * into v_inv from public.business_invitations where id=p_invitation_id for update;
  if not found then raise exception 'Invitation not found' using errcode='P0002'; end if;
  if not private.has_business_role(v_inv.business_id,array['owner','admin']) then raise exception 'Only owners and admins can revoke invitations' using errcode='42501'; end if;
  if v_inv.accepted_at is not null then raise exception 'An accepted invitation cannot be revoked' using errcode='22023'; end if;
  update public.business_invitations set revoked_at=coalesce(revoked_at,now()) where id=p_invitation_id;
end;
$function$;

revoke all on function public.revoke_business_invitation(uuid) from public,anon;
grant execute on function public.revoke_business_invitation(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.set_business_member_job_title(p_business_id uuid, p_member_id uuid, p_job_title text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_title text:=btrim(coalesce(p_job_title,''));
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not private.has_business_role(p_business_id,array['owner','admin']) then raise exception 'Only owners and admins can change team job titles' using errcode='42501'; end if;
  if char_length(v_title) not between 2 and 80 then raise exception 'Job title must be between 2 and 80 characters' using errcode='22023'; end if;
  update public.business_memberships set job_title=v_title where business_id=p_business_id and user_id=p_member_id;
  if not found then raise exception 'Team member not found' using errcode='P0002'; end if;
end;
$function$;

revoke all on function public.set_business_member_job_title(uuid,uuid,text) from public,anon;
grant execute on function public.set_business_member_job_title(uuid,uuid,text) to authenticated;
