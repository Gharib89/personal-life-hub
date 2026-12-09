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
    default_task_list_id: column.text,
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

const task_lists = new Table(
  {
    user_id: column.text,
    name: column.text,
    source: column.text,
    position: column.integer,
    version: column.integer,
    created_at: column.text,
    updated_at: column.text,
  },
  { trackPrevious: { columns: ['version'] } },
);

// due_date is YYYY-MM-DD and due_time HH:MM:SS, both in the User's time zone; recurrence is the rule as
// JSON text (ADR 0008); completed_at is an ISO instant. next_task_id is the backend's, set when a
// completed Recurring Task created its next Task.
const tasks = new Table(
  {
    user_id: column.text,
    task_list_id: column.text,
    title: column.text,
    notes: column.text,
    due_date: column.text,
    due_time: column.text,
    priority: column.text,
    recurrence: column.text,
    completed_at: column.text,
    next_task_id: column.text,
    version: column.integer,
    created_at: column.text,
    updated_at: column.text,
  },
  { trackPrevious: { columns: ['version'] } },
);

const subtasks = new Table(
  {
    user_id: column.text,
    task_id: column.text,
    title: column.text,
    position: column.integer,
    completed: column.integer,
    version: column.integer,
    created_at: column.text,
    updated_at: column.text,
  },
  { trackPrevious: { columns: ['version'] } },
);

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

// One row per UTC day, the same on every device and never written here: `day` is YYYY-MM-DD,
// `rates` the day's table as JSON text (units of each currency one `base` buys), and
// `retrieved_at` and `stale_after` instants as PowerSync writes them, `YYYY-MM-DD hh:mm:ss.sssZ`.
const rate_snapshots = new Table({
  day: column.text,
  base: column.text,
  rates: column.text,
  retrieved_at: column.text,
  stale_after: column.text,
});

const folders = new Table(
  {
    user_id: column.text,
    name: column.text,
    position: column.integer,
    version: column.integer,
    created_at: column.text,
    updated_at: column.text,
  },
  { trackPrevious: { columns: ['version'] } },
);

// body is the Markdown subset of ADR 0020; tags is a JSON array of Tag names; pinned is 0 or 1.
const notes = new Table(
  {
    user_id: column.text,
    folder_id: column.text,
    title: column.text,
    body: column.text,
    tags: column.text,
    pinned: column.integer,
    version: column.integer,
    created_at: column.text,
    updated_at: column.text,
  },
  { trackPrevious: { columns: ['version'] } },
);

// The backend creates these with the image; the device only reads them.
const attachments = new Table({
  user_id: column.text,
  note_id: column.text,
  content_type: column.text,
  byte_size: column.integer,
  version: column.integer,
  created_at: column.text,
  updated_at: column.text,
});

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
  tasks,
  subtasks,
  modules,
  layouts,
  rate_snapshots,
  folders,
  notes,
  attachments,
  saved_locations,
});
export type Database = (typeof AppSchema)['types'];
export type PreferencesRecord = Database['preferences'];
export type TaskListRecord = Database['task_lists'];
export type TaskRecord = Database['tasks'];
export type SubtaskRecord = Database['subtasks'];
export type ModuleRecord = Database['modules'];
export type LayoutRecord = Database['layouts'];
export type RateSnapshotRecord = Database['rate_snapshots'];
export type FolderRecord = Database['folders'];
export type NoteRecord = Database['notes'];
export type SavedLocationRecord = Database['saved_locations'];
