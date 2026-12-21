alter table direct_messages add column if not exists reacts jsonb not null default '{}'::jsonb;

create or replace function react_dm(m bigint, e text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if e is not null and (length(e) = 0 or length(e) > 16) then
    raise exception 'not a reaction';
  end if;
  update direct_messages
     set reacts = case when e is null then reacts - auth.uid()::text
                       else reacts || jsonb_build_object(auth.uid()::text, e) end
   where id = m and auth.uid() in (sender, recipient);
end;
$$;
revoke all on function react_dm(bigint, text) from public, anon;
grant execute on function react_dm(bigint, text) to authenticated;

notify pgrst, 'reload schema';

select column_name, data_type from information_schema.columns where table_name = 'direct_messages' and column_name = 'reacts';
