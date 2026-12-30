-- Run once in the target PostgreSQL environment. No client grants on this schema.
begin;
create schema bizpilot;
revoke all on schema bizpilot from public,anon,authenticated,service_role;
create table bizpilot.bridge (digest text primary key);
create table bizpilot.workspaces (
  id uuid primary key default gen_random_uuid(),
  revision integer not null default 0,
  state jsonb
);
create table bizpilot.accounts (
  name text primary key, salt text not null, verifier text not null,
  kind text not null check (kind in ('sales','manager','member')),
  workspace uuid references bizpilot.workspaces(id), seat text,
  check ((kind='sales' and workspace is null and seat is null)
    or (kind='manager' and workspace is not null and seat is null)
    or (kind='member' and workspace is not null and seat is not null)),
  unique(workspace,seat)
);
create table bizpilot.sessions (
  digest text primary key, account text not null references bizpilot.accounts(name) on delete cascade,
  expires timestamptz not null default now()+interval '12 hours'
);
create index on bizpilot.sessions (expires);
create index on bizpilot.sessions (account);
create table bizpilot.invites (
  digest text primary key, workspace uuid not null references bizpilot.workspaces(id) on delete cascade,
  seat text not null, expires timestamptz not null default now()+interval '24 hours',
  unique (workspace,seat)
);
create table bizpilot.limits (scope text primary key, attempts integer not null, until_at timestamptz not null);
revoke all on all tables in schema bizpilot from public,anon,authenticated,service_role;
alter table bizpilot.workspaces enable row level security;
alter table bizpilot.accounts enable row level security;
alter table bizpilot.sessions enable row level security;
alter table bizpilot.invites enable row level security;
alter table bizpilot.bridge enable row level security;
alter table bizpilot.limits enable row level security;
commit;
