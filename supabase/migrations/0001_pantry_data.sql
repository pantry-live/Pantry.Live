create table if not exists public.pantry_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.pantry_data enable row level security;

create policy "pantry_data_select_own"
  on public.pantry_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "pantry_data_insert_own"
  on public.pantry_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "pantry_data_update_own"
  on public.pantry_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "pantry_data_delete_own"
  on public.pantry_data for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.pantry_data from anon;
grant select, insert, update, delete on public.pantry_data to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger pantry_data_set_updated_at
  before update on public.pantry_data
  for each row execute function public.set_updated_at();

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.set_updated_at() from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
