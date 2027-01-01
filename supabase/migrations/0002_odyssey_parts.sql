-- Private staging table used while simulations are being loaded.
create table if not exists public.odyssey_parts (name text primary key, data jsonb not null);
alter table public.odyssey_parts enable row level security;
revoke all on public.odyssey_parts from anon, authenticated;
grant select, insert, update, delete on public.odyssey_parts to service_role;
