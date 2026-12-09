-- Exchange rates (Rates Module). The backend fetches one rate table a day and keeps
-- each day's snapshot as the hub's own history. A snapshot is the same for every
-- User, so it has no owner and syncs to every device; each device converts it into
-- its User's base currency. `stale_after` is the retrieval time plus 26 hours
-- (BR-13), stored so the rule lives here and the app only compares it with now.

create table public.rate_snapshots (
  id uuid primary key,
  day date not null unique,
  base text not null check (base ~ '^[A-Z]{3}$'),
  rates jsonb not null check (jsonb_typeof(rates) = 'object'),
  retrieved_at timestamptz not null,
  stale_after timestamptz not null
);

alter table public.rate_snapshots enable row level security;

alter table public.modules drop constraint modules_module_check;
alter table public.modules add constraint modules_module_check
  check (module in ('calendar', 'tasks', 'notes', 'weather', 'prayer_times', 'rates'));

-- Users provisioned before this migration get the Module provisioning now creates.
-- Their sign-up time stands in for the Clock, which a migration cannot read.
insert into public.modules (id, user_id, module, enabled, settings, version, updated_at)
select gen_random_uuid(), u.id, 'rates', true, '{}'::jsonb, 1, u.created_at
from public.users u;

alter publication powersync add table public.rate_snapshots;
