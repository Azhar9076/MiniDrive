alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.files enable row level security;
alter table storage.objects enable row level security;

create policy drive_objects_select_own on storage.objects
for select to authenticated using (
  bucket_id = 'drive' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy drive_objects_insert_own on storage.objects
for insert to authenticated with check (
  bucket_id = 'drive' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy drive_objects_delete_own on storage.objects
for delete to authenticated using (
  bucket_id = 'drive' and (storage.foldername(name))[1] = (select auth.uid())::text
);
