create or replace function public.enforce_approved_delivery_edit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.data->'approvedBy' is not null
     and old.data->'approvedBy' <> 'null'::jsonb
     and new.data is distinct from old.data
     and auth.role() = 'authenticated'
     and not public.is_root() then
    raise exception 'approved_delivery_locked'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_approved_delivery_edit on public.delivery_notices;
create trigger trg_guard_approved_delivery_edit
before update on public.delivery_notices
for each row execute function public.enforce_approved_delivery_edit();
