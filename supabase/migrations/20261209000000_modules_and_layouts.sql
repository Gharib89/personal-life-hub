-- Modules and Layouts (BR-02). A Module is enabled and set once per account, so
-- every device shares one row per Module. A Layout belongs to a platform: one
-- row for web and one for mobile, each an ordered list of
-- {module, span, rows, hidden} (ADR 0015). An enabled Module with no entry
-- shows last at its default size, so `[]` is the default Layout.

create table public.modules (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  module text not null
    check (module in ('calendar', 'tasks', 'notes', 'weather', 'prayer_times')),
  enabled boolean not null,
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  version integer not null default 1,
  updated_at timestamptz not null,
  unique (user_id, module)
);

create table public.layouts (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  platform text not null check (platform in ('web', 'mobile')),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  version integer not null default 1,
  updated_at timestamptz not null,
  unique (user_id, platform)
);

alter table public.modules enable row level security;
alter table public.layouts enable row level security;

-- Users provisioned before this migration get what provisioning now creates.
-- Their sign-up time stands in for the Clock, which a migration cannot read.
insert into public.modules (id, user_id, module, enabled, settings, version, updated_at)
select gen_random_uuid(), u.id, m.module, true, '{}'::jsonb, 1, u.created_at
from public.users u
cross join (values ('calendar'), ('tasks'), ('notes'), ('weather'), ('prayer_times')) as m (module);

insert into public.layouts (id, user_id, platform, items, version, updated_at)
select gen_random_uuid(), u.id, p.platform, '[]'::jsonb, 1, u.created_at
from public.users u
cross join (values ('web'), ('mobile')) as p (platform);

alter publication powersync add table public.modules, public.layouts;
