-- Bound what the Rates stream sends each device (#169). PowerSync cannot filter a
-- stream on the time (no now(), no range on a time), so the daily rates fetch keeps
-- `in_sync_window` true for the snapshots of the last 7 UTC days, the newest day
-- included, and false for older ones, and the stream syncs only the rows it marks.
-- That covers History's five days, the previous close and one missed fetch. The
-- table keeps every snapshot; only the download is bounded.

alter table public.rate_snapshots
  add column in_sync_window boolean not null default false;

-- Snapshots stored before this migration, marked from the database's clock until
-- the next daily run marks them from the Clock.
update public.rate_snapshots
set in_sync_window = day >= (now() at time zone 'UTC')::date - 6;
