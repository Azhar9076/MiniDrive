create table public.folders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_folder_id uuid references public.folders(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint folders_name_check check (
    char_length(btrim(name)) between 1 and 255 and position('/' in name) = 0
  )
);

alter table public.folders enable row level security;

create policy folders_select_own on public.folders
for select to authenticated using (user_id = (select auth.uid()));
create policy folders_insert_own on public.folders
for insert to authenticated with check (user_id = (select auth.uid()));
create policy folders_update_own on public.folders
for update to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
create policy folders_delete_own on public.folders
for delete to authenticated using (user_id = (select auth.uid()));
