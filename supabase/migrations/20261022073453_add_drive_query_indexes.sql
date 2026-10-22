create index if not exists folders_user_parent_idx
on public.folders (user_id, parent_folder_id);
create index if not exists files_user_folder_idx
on public.files (user_id, folder_id);
