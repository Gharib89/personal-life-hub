-- Walking skeleton: the hub's User, Preferences, and the first containers.
-- No time defaults: timestamps are parameters supplied by the backend Clock (ADR 0012).
-- RLS is enabled with no policies: clients never touch Postgres directly.
-- Writes go through the backend, reads through PowerSync.

create table public.users (
  id uuid primary key,
  created_at timestamptz not null
);

create table public.preferences (
  id uuid primary key references public.users (id),
  display_name text not null,
  time_zone text not null,
  first_day_of_week smallint not null check (first_day_of_week between 0 and 6),
  temperature_unit text not null check (temperature_unit in ('celsius', 'fahrenheit')),
  base_currency text not null check (base_currency ~ '^[A-Z]{3}$'),
  version integer not null default 1,
  updated_at timestamptz not null
);

create table public.calendars (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  name text not null,
  source text not null check (source = 'local'),
  version integer not null default 1,
  created_at timestamptz not null
);

create table public.task_lists (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  name text not null,
  source text not null check (source = 'local'),
  version integer not null default 1,
  created_at timestamptz not null
);

create index calendars_user_id_idx on public.calendars (user_id);
create index task_lists_user_id_idx on public.task_lists (user_id);

alter table public.users enable row level security;
alter table public.preferences enable row level security;
alter table public.calendars enable row level security;
alter table public.task_lists enable row level security;

-- Explicit list keeps pg-boss tables out of replication.
create publication powersync for table
  public.users,
  public.preferences,
  public.calendars,
  public.task_lists;
