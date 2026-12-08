import { column, Schema, Table } from '@powersync/common';

// Columns mirror supabase/migrations/*.sql; `id` is implicit. PowerSync holds timestamps as text
// and booleans/smallints as integers.
const preferences = new Table(
  {
    display_name: column.text,
    time_zone: column.text,
    first_day_of_week: column.integer,
    temperature_unit: column.text,
    base_currency: column.text,
    ai_enabled: column.integer,
    language: column.text,
    hijri_display: column.integer,
    hijri_adjustment: column.integer,
    default_location_id: column.text,
    version: column.integer,
    updated_at: column.text,
  },
  // The version a queued edit was made against travels with it as its base (ADR 0010).
  { trackPrevious: { columns: ['version'] } },
);

const calendars = new Table({
  user_id: column.text,
  name: column.text,
  source: column.text,
  version: column.integer,
  created_at: column.text,
});

const task_lists = new Table({
  user_id: column.text,
  name: column.text,
  source: column.text,
  version: column.integer,
  created_at: column.text,
});

// One row per Module for the whole account; `settings` is the Module's settings as JSON text.
const modules = new Table(
  {
    user_id: column.text,
    module: column.text,
    enabled: column.integer,
    settings: column.text,
    version: column.integer,
    updated_at: column.text,
  },
  { trackPrevious: { columns: ['version'] } },
);

// One row per platform (web, mobile); `items` is the Layout as JSON text (ADR 0015).
const layouts = new Table(
  {
    user_id: column.text,
    platform: column.text,
    items: column.text,
    version: column.integer,
    updated_at: column.text,
  },
  { trackPrevious: { columns: ['version'] } },
);

// A named place the User keeps (ADR 0003); the device inserts it, so `version` starts at 1 here too.
const saved_locations = new Table({
  user_id: column.text,
  name: column.text,
  place: column.text,
  country: column.text,
  country_code: column.text,
  latitude: column.real,
  longitude: column.real,
  time_zone: column.text,
  version: column.integer,
  updated_at: column.text,
});

export const AppSchema = new Schema({
  preferences,
  calendars,
  task_lists,
  modules,
  layouts,
  saved_locations,
});
export type Database = (typeof AppSchema)['types'];
export type PreferencesRecord = Database['preferences'];
export type ModuleRecord = Database['modules'];
export type LayoutRecord = Database['layouts'];
export type SavedLocationRecord = Database['saved_locations'];
