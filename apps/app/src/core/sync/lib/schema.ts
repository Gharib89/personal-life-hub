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

export const AppSchema = new Schema({ preferences, calendars, task_lists });
export type Database = (typeof AppSchema)['types'];
export type PreferencesRecord = Database['preferences'];
