drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles for insert to authenticated
with check (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_delete_own on public.profiles for delete to authenticated
using (id = (select auth.uid()));

drop policy if exists folders_select_own on public.folders;
drop policy if exists folders_insert_own on public.folders;
drop policy if exists folders_update_own on public.folders;
drop policy if exists folders_delete_own on public.folders;
create policy folders_select_own on public.folders for select to authenticated
using (user_id = (select auth.uid()));
create policy folders_insert_own on public.folders for insert to authenticated
with check (
  user_id = (select auth.uid()) and
  (parent_folder_id is null or exists (
    select 1 from public.folders as parent
    where parent.id = parent_folder_id and parent.user_id = (select auth.uid())
  ))
);
create policy folders_update_own on public.folders for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid()) and
  (parent_folder_id is null or exists (
    select 1 from public.folders as parent
    where parent.id = parent_folder_id and parent.user_id = (select auth.uid())
  ))
);
create policy folders_delete_own on public.folders for delete to authenticated
using (user_id = (select auth.uid()));

drop policy if exists files_select_own on public.files;
drop policy if exists files_insert_own on public.files;
drop policy if exists files_update_own on public.files;
drop policy if exists files_delete_own on public.files;
create policy files_select_own on public.files for select to authenticated
using (user_id = (select auth.uid()));
create policy files_insert_own on public.files for insert to authenticated
with check (
  user_id = (select auth.uid()) and
  (folder_id is null or exists (
    select 1 from public.folders as parent
    where parent.id = folder_id and parent.user_id = (select auth.uid())
  ))
);
create policy files_update_own on public.files for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid()) and
  (folder_id is null or exists (
    select 1 from public.folders as parent
    where parent.id = folder_id and parent.user_id = (select auth.uid())
  ))
);
create policy files_delete_own on public.files for delete to authenticated
using (user_id = (select auth.uid()));

drop policy if exists drive_objects_select_own on storage.objects;
drop policy if exists drive_objects_insert_own on storage.objects;
drop policy if exists drive_objects_update_own on storage.objects;
drop policy if exists drive_objects_delete_own on storage.objects;
create policy drive_objects_select_own on storage.objects for select to authenticated
using (bucket_id = 'drive' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy drive_objects_insert_own on storage.objects for insert to authenticated
with check (bucket_id = 'drive' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy drive_objects_update_own on storage.objects for update to authenticated
using (bucket_id = 'drive' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'drive' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy drive_objects_delete_own on storage.objects for delete to authenticated
using (bucket_id = 'drive' and (storage.foldername(name))[1] = (select auth.uid())::text);
