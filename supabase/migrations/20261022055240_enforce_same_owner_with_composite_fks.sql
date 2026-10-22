alter table public.folders drop constraint folders_parent_folder_id_fkey;
alter table public.folders
add constraint folders_parent_same_owner_fkey
foreign key (parent_folder_id, user_id)
references public.folders (id, user_id) on delete cascade;

alter table public.files drop constraint files_folder_id_fkey;
alter table public.files
add constraint files_folder_same_owner_fkey
foreign key (folder_id, user_id)
references public.folders (id, user_id) on delete cascade;
