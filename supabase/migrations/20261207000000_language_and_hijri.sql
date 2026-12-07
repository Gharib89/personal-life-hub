-- The language Preference, and hijri display with its Hijri Adjustment (#38).
-- The defaults fill the rows that exist; provisioning writes each value itself.

alter table public.preferences
  add column language text not null default 'en' check (language in ('en', 'ar')),
  add column hijri_display boolean not null default false,
  add column hijri_adjustment smallint not null default 0 check (hijri_adjustment between -2 and 2);
