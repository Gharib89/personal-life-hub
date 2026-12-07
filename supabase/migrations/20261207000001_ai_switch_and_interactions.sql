-- The AI switch and the AI Interaction log (BR-22).
-- AI is off until the User turns it on.

alter table public.preferences
  add column ai_enabled boolean not null default false;

-- One row per request to the AI service, refused and unavailable ones included.
-- It stays on the server: it is not in the powersync publication.
-- confirmed is null until the User confirms or cancels what the call proposed.
create table public.ai_interactions (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  feature text not null check (feature in ('capture', 'briefing')),
  sent jsonb not null,
  outcome text not null check (outcome in ('ok', 'refused', 'unavailable')),
  received jsonb not null,
  item_ids uuid[] not null default '{}',
  confirmed boolean,
  confirmed_at timestamptz,
  created_at timestamptz not null,
  check ((confirmed is null) = (confirmed_at is null))
);

create index ai_interactions_user_id_idx on public.ai_interactions (user_id, created_at);
-- The daily lapse deletes by age across every User.
create index ai_interactions_created_at_idx on public.ai_interactions (created_at);

alter table public.ai_interactions enable row level security;
