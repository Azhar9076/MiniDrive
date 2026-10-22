create or replace function public.reject_folder_cycle()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  cycle_found boolean;
begin
  if new.parent_folder_id is null then
    return new;
  end if;

  if new.id = new.parent_folder_id then
    raise exception 'A folder cannot be moved into itself';
  end if;

  with recursive ancestors(id, parent_folder_id) as (
    select folder.id, folder.parent_folder_id
    from public.folders as folder
    where folder.id = new.parent_folder_id
      and folder.user_id = new.user_id
    union
    select folder.id, folder.parent_folder_id
    from public.folders as folder
    join ancestors as ancestor on folder.id = ancestor.parent_folder_id
    where folder.user_id = new.user_id
  )
  select exists(select 1 from ancestors where id = new.id)
  into cycle_found;

  if cycle_found then
    raise exception 'A folder cannot be moved into one of its descendants';
  end if;

  return new;
end;
$function$;

create trigger folders_reject_cycle
before insert or update of parent_folder_id on public.folders
for each row execute function public.reject_folder_cycle();
