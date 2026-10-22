create or replace function public.get_folder_storage_paths(target uuid)
returns setof text
language sql
stable
security invoker
set search_path = ''
as $function$
  with recursive tree as (
    select id from public.folders where id = target
    union all
    select child.id
    from public.folders as child
    join tree as parent on child.parent_folder_id = parent.id
  )
  select file.storage_path
  from public.files as file
  where file.folder_id in (select id from tree);
$function$;
