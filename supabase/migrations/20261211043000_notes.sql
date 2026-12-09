-- Notes, Folders, Tags and image Attachments (#43). A Folder has no parent, so
-- Folders are single-level, and a Note names at most one Folder. Tags are names
-- on the Note itself, grouping Notes across Folders. A Note's body is the
-- Markdown subset of ADR 0020, so it holds rich text, checklists and the
-- places its Attachments show.

create table public.folders (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  name text not null check (length(name) between 1 and 500),
  position integer not null default 0,
  version integer not null default 1,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table public.notes (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  folder_id uuid references public.folders (id),
  title text not null default '' check (length(title) <= 500),
  body text not null default '' check (length(body) <= 100000),
  tags jsonb not null default '[]' check (jsonb_typeof(tags) = 'array'),
  pinned boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

-- An image's bytes live in the private `attachments` bucket at
-- <user_id>/<id>; the backend alone writes them and signs links to them.
create table public.attachments (
  id uuid primary key,
  user_id uuid not null references public.users (id),
  note_id uuid not null references public.notes (id),
  content_type text not null
    check (content_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif')),
  byte_size integer not null check (byte_size > 0),
  version integer not null default 1,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create index folders_user_id_idx on public.folders (user_id);
create index notes_user_id_idx on public.notes (user_id);
create index notes_folder_id_idx on public.notes (folder_id);
create index attachments_user_id_idx on public.attachments (user_id);
create index attachments_note_id_idx on public.attachments (note_id);

alter table public.folders enable row level security;
alter table public.notes enable row level security;
alter table public.attachments enable row level security;

alter publication powersync
  add table public.folders, public.notes, public.attachments;

-- The private bucket. A database without Supabase Storage (the tests') has no
-- storage schema; there the backend's store is a fake.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public)
    values ('attachments', 'attachments', false)
    on conflict (id) do nothing;
  end if;
end
$$;
