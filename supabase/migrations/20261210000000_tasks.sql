-- Task Lists, Tasks and Subtasks, with Recurring Tasks (#42). Every Task is on
-- exactly one Task List; a completed Task stays a Task (BR-04). A Recurring
-- Task's rule is the shared pattern set of ADR 0008, as JSON; completing it
-- creates the next Task and records it in next_task_id, so it is created once.

alter table public.task_lists
  add column position integer not null default 0,
  add column updated_at timestamptz;
update public.task_lists set updated_at = created_at;
alter table public.task_lists alter column updated_at set not null;

create table public.tasks (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  task_list_id uuid not null references public.task_lists (id),
  title text not null check (length(title) between 1 and 500),
  notes text not null default '',
  due_date date,
  due_time time,
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high')),
  recurrence jsonb check (jsonb_typeof(recurrence) = 'object'),
  completed_at timestamptz,
  next_task_id uuid references public.tasks (id),
  version integer not null default 1,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  -- A due time, and a recurrence rule, each count from a due date.
  check (due_time is null or due_date is not null),
  check (recurrence is null or due_date is not null)
);

create table public.subtasks (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  task_id uuid not null references public.tasks (id),
  title text not null check (length(title) between 1 and 500),
  position integer not null default 0,
  completed boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create index tasks_user_id_idx on public.tasks (user_id);
create index tasks_task_list_id_idx on public.tasks (task_list_id);
create index subtasks_user_id_idx on public.subtasks (user_id);
create index subtasks_task_id_idx on public.subtasks (task_id);

alter table public.tasks enable row level security;
alter table public.subtasks enable row level security;

-- The Default Task List Capture and quick-add file into; with none (its list
-- deleted), the app files into the first Task List. Users provisioned before
-- this migration get their first Task List.
alter table public.preferences
  add column default_task_list_id uuid
    references public.task_lists (id) on delete set null;
update public.preferences p
set default_task_list_id = (
  select t.id from public.task_lists t
  where t.user_id = p.id
  order by t.created_at, t.id
  limit 1
);

alter publication powersync add table public.tasks, public.subtasks;
