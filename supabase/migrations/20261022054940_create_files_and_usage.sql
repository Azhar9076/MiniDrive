create table public.files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  size bigint not null,
  mime_type text not null default 'application/octet-stream',
  storage_path text not null unique,
  folder_id uuid references public.folders(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint files_name_check check (
    char_length(btrim(name)) between 1 and 255 and position('/' in name) = 0
  ),
  constraint files_size_check check (size >= 0),
  constraint files_storage_path_matches check (storage_path = user_id::text || '/' || id::text)
);

alter table public.files enable row level security;

create policy files_select_own on public.files
for select to authenticated using (user_id = (select auth.uid()));
create policy files_insert_own on public.files
for insert to authenticated with check (user_id = (select auth.uid()));
create policy files_update_own on public.files
for update to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
create policy files_delete_own on public.files
for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.get_storage_usage()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $function$
  select coalesce(sum(size), 0)::bigint
  from public.files
  where user_id = (select auth.uid());
$function$;
