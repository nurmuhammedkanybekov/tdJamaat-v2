update storage.buckets set public = false where id = 'member-photos';

drop policy if exists "public read member photos" on storage.objects;
drop policy if exists "signed-in read member photos" on storage.objects;
create policy "signed-in read member photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'member-photos' and can_view_results());

select 'bucket is private' as check, case when not public then 'ok' else 'STILL PUBLIC' end as result
from storage.buckets where id = 'member-photos'
union all
select 'no public read policy', case when count(*) = 0 then 'ok' else 'STILL THERE' end
from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'public read member photos';
