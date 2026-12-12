-- The owner/admin SELECT policy already limits visible rows.
-- Grant the table privilege required for PostgREST SELECT; RLS remains enabled.
grant select on table public.business_invitations to authenticated;