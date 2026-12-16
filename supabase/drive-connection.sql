create table public.drive_oauth_states (
  state_hash text primary key,
  verifier text not null,
  email text not null,
  expires_at timestamptz not null
);
alter table public.drive_oauth_states enable row level security;
revoke all on public.drive_oauth_states from public, anon, authenticated;
grant all on public.drive_oauth_states to service_role;
create index drive_oauth_states_expiry on public.drive_oauth_states(expires_at);
create table public.drive_connection (
  id text primary key check (id = 'factory'),
  refresh_token_encrypted text not null,
  account_email text not null,
  connected_by text not null,
  connected_at timestamptz not null default now()
);
alter table public.drive_connection enable row level security;
revoke all on public.drive_connection from public, anon, authenticated;
grant all on public.drive_connection to service_role;
