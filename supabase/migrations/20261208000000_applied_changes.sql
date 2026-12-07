-- The change ids the write API has applied, per User (ADR 0010), so a change
-- the device re-sends after the backend applied it is answered as applied
-- with the version it produced, not as a Sync Conflict.
-- It stays on the server: it is not in the powersync publication.
create table public.applied_changes (
  user_id uuid not null references public.users (id),
  change_id text not null,
  version integer not null,
  primary key (user_id, change_id)
);

alter table public.applied_changes enable row level security;
