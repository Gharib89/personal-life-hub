-- Saved Locations and the Default Location (ADR 0003). A Saved Location is a
-- named place the User found by place-name search or filled from the device's
-- position: `name` is the User's own ("Home"), `place` what the search found
-- ("Nasr City"). A position on the web has no country, so country is optional.
-- The Default Location is a Preference: one column, so at most one by
-- construction, and the backend fills it with the first Saved Location.

create table public.saved_locations (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  name text not null check (length(name) between 1 and 80),
  place text not null check (length(place) between 1 and 120),
  country text check (length(country) between 1 and 80),
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  time_zone text not null,
  version integer not null default 1,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  -- The target of the Preferences' composite key below.
  unique (id, user_id)
);

alter table public.saved_locations enable row level security;

-- The Default Location must be one of the User's own Saved Locations.
alter table public.preferences
  add column default_location_id uuid,
  add foreign key (default_location_id, id)
    references public.saved_locations (id, user_id);

alter publication powersync add table public.saved_locations;
