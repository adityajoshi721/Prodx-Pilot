-- Product Odyssey tables. Only the Edge Function (service role) may touch them:
-- row level security is on with no policies, and browser roles have no grants.
create table if not exists public.odyssey_settings (id int primary key default 1 check (id = 1), open boolean not null default false, revealed boolean not null default false, pack_version text, pack jsonb);
insert into public.odyssey_settings (id) values (1) on conflict do nothing;
create table if not exists public.odyssey_accounts (user_id text primary key, role text not null check (role in ('team','test','admin')), team_id text, salt text not null, hash text not null, seen bigint);
create table if not exists public.odyssey_sessions (token_hash text primary key, user_id text not null references public.odyssey_accounts(user_id) on delete cascade, expires bigint not null);
create index if not exists odyssey_sessions_user on public.odyssey_sessions(user_id);
create table if not exists public.odyssey_runs (key text primary key, version bigint not null, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.odyssey_hits (key text primary key, since bigint not null, count int not null);

create or replace function public.odyssey_hit(k text, w bigint, t bigint) returns int language sql security invoker set search_path = '' as $$
  insert into public.odyssey_hits as h (key, since, count) values (k, t, 1)
  on conflict (key) do update set since = case when t - h.since < w then h.since else t end, count = case when t - h.since < w then h.count + 1 else 1 end
  returning count;
$$;

do $$ declare n text; begin
  foreach n in array array['odyssey_settings','odyssey_accounts','odyssey_sessions','odyssey_runs','odyssey_hits'] loop
    execute format('alter table public.%I enable row level security', n);
    execute format('revoke all on public.%I from anon, authenticated', n);
    execute format('grant select, insert, update, delete on public.%I to service_role', n);
  end loop;
end $$;
revoke all on function public.odyssey_hit(text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.odyssey_hit(text, bigint, bigint) to service_role;
