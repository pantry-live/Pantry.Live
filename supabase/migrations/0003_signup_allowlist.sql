create schema if not exists private;

revoke all on schema private from public, anon, authenticated;

create table private.signup_allowlist (
  email text primary key,
  created_at timestamptz not null default now(),
  constraint signup_allowlist_email_normalized check (
    email = lower(btrim(email)) and email <> ''
  )
);

alter table private.signup_allowlist enable row level security;

revoke all on table private.signup_allowlist from public, anon, authenticated;

create or replace function public.before_user_created_hook(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_email text := lower(btrim(coalesce(event -> 'user' ->> 'email', '')));
begin
  if signup_email <> '' and exists (
    select 1
    from private.signup_allowlist
    where email = signup_email
  ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'This Google account is not on the Pantry tester allowlist.'
    )
  );
end;
$$;

revoke all on function public.before_user_created_hook(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created_hook(jsonb) to supabase_auth_admin;
