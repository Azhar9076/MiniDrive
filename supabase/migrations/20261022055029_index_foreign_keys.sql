create extension if not exists pg_trgm with schema extensions;

create unique index folders_id_user_id_key on public.folders (id, user_id);
create index folders_parent_owner_idx on public.folders (parent_folder_id, user_id);
create index files_folder_owner_idx on public.files (folder_id, user_id);

create unique index folders_name_unique_root
on public.folders (user_id, lower(name)) where parent_folder_id is null;
create unique index folders_name_unique_nested
on public.folders (user_id, parent_folder_id, lower(name)) where parent_folder_id is not null;
create unique index files_name_unique_root
on public.files (user_id, lower(name)) where folder_id is null;
create unique index files_name_unique_nested
on public.files (user_id, folder_id, lower(name)) where folder_id is not null;

create index folders_name_trgm_idx on public.folders using gin (name extensions.gin_trgm_ops);
create index files_name_trgm_idx on public.files using gin (name extensions.gin_trgm_ops);
