create table public.drive_files (
  id text primary key,
  section text not null check (section in ('sales','projects','inventory','users','profiles')),
  owner_email text not null,
  name text not null,
  mime text not null,
  size bigint not null check (size >= 0),
  created_at timestamptz not null default now()
);
alter table public.drive_files enable row level security;
revoke all on public.drive_files from public,anon,authenticated;
grant all on public.drive_files to service_role;
