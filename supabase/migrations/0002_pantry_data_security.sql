alter table public.pantry_data
  add constraint pantry_data_is_object check (jsonb_typeof(data) = 'object'),
  add constraint pantry_data_size check (octet_length(data::text) <= 2097152);

revoke all on table public.pantry_data from public, anon, authenticated;
grant select, insert, update, delete on table public.pantry_data to authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
