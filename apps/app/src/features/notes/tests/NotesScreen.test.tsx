// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import NotesScreen from '../NotesScreen';
import { render } from '../../../../test-support/render';

// The picker's native module does not exist under happy-dom: it always picks one PNG.
vi.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: vi.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///board.png', mimeType: 'image/png' }],
  })),
}));
// No backend runs here: the upload waits until a test lets it finish, and the queue never drains, so the
// image hook does not wait for it. finishUpload stays unset until the hook has started the upload.
let finishUpload: (() => void) | undefined;
vi.mock('../../../core/auth', async (importOriginal) => {
  const auth = await importOriginal<typeof import('../../../core/auth')>();
  return {
    ...auth,
    api: {
      ...auth.api,
      uploadAttachment: vi.fn(
        () =>
          new Promise((resolve) => {
            finishUpload = () => resolve({ outcome: 'applied' });
          }),
      ),
    },
  };
});
vi.mock('../../../core/sync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../core/sync')>()),
  settleUploads: async () => {},
}));

let db: ReturnType<typeof useDatabase>;
let screen: Awaited<ReturnType<typeof render>>;

function Probe() {
  db = useDatabase();
  return null;
}

const mount = () =>
  render(
    <SyncProvider>
      <I18nProvider>
        <Probe />
        <NotesScreen />
      </I18nProvider>
    </SyncProvider>,
  );

// The Note editor and the Folder sheet are Sheets, react-native-web Modals, which render outside the screen's container.
const byTestId = (id: string) => {
  const selector = `[data-testid="${id}"]`;
  return (
    screen.container.querySelector<HTMLElement>(selector) ??
    document.querySelector<HTMLElement>(selector)
  );
};
const press = (id: string) =>
  act(async () => {
    byTestId(id)?.click();
  });

// Types into a react-native-web TextInput the way the browser does, so React's onChange sees it; a multiline
// one is a textarea.
async function typeInto(id: string, value: string) {
  await act(async () => {
    const input = byTestId(id) as HTMLInputElement | HTMLTextAreaElement;
    const proto =
      input instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

// A write and the reactive read that follows it take longer than vi.waitFor's default second when the suite's
// workers load the machine together.
const eventually = (check: () => unknown) =>
  vi.waitFor(check, { timeout: 5_000 });
vi.setConfig({ testTimeout: 20_000 });

const notesOf = () =>
  db.getAll<{
    id: string;
    title: string;
    body: string;
    folder_id: string | null;
    tags: string;
    pinned: number;
  }>('SELECT id, title, body, folder_id, tags, pinned FROM notes');

const rowIds = () =>
  [
    ...screen.container.querySelectorAll<HTMLElement>(
      '[data-testid^="note-row-"]',
    ),
  ].map((row) => row.dataset.testid);

const seed = (
  id: string,
  title: string,
  body: string,
  extra: { folder?: string; tags?: string[]; pinned?: boolean; at: string },
) =>
  db.execute(
    'INSERT INTO notes (id, folder_id, title, body, tags, pinned, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
    [
      id,
      extra.folder ?? null,
      title,
      body,
      JSON.stringify(extra.tags ?? []),
      extra.pinned ? 1 : 0,
      extra.at,
    ],
  );

beforeEach(async () => {
  screen = await mount();
  for (const table of ['attachments', 'notes', 'folders'])
    await db.execute(`DELETE FROM ${table}`);
  await db.execute(
    "INSERT INTO folders (id, name, position, version) VALUES ('f1', 'Recipes', 0, 1), ('f2', 'Work', 1, 1)",
  );
  await eventually(() =>
    expect(byTestId('notes-filter-folder-Work')).not.toBeNull(),
  );
  // The database outlives each test, so the screen first renders the previous test's Notes: wait until the
  // delete has reached it.
  await eventually(() => expect(rowIds()).toEqual([]));
});

afterEach(async () => {
  await screen.unmount();
});

describe('NotesScreen', () => {
  it('lists pinned Notes first, then the most recently changed', async () => {
    await seed('a', 'Old', '', { at: '2026-12-01T00:00:00Z' });
    await seed('b', 'New', '', { at: '2026-12-05T00:00:00Z' });
    await seed('c', 'Pinned', '', { pinned: true, at: '2026-11-01T00:00:00Z' });

    await eventually(() =>
      expect(rowIds()).toEqual([
        'note-row-Pinned',
        'note-row-New',
        'note-row-Old',
      ]),
    );
    expect(byTestId('note-pinned-Pinned')).not.toBeNull();
    expect(byTestId('note-pinned-New')).toBeNull();
  });

  it('shows an untitled Note as Untitled, with the first line of its body', async () => {
    await seed('a', '', '\n# Soup\nsecond', { at: '2026-12-01T00:00:00Z' });

    await eventually(() =>
      expect(byTestId('note-row-untitled')).not.toBeNull(),
    );
    expect(byTestId('note-row-untitled')?.textContent).toContain('Untitled');
    expect(byTestId('note-row-untitled')?.textContent).toContain('Soup');
  });

  it('searches titles and bodies, and says so when nothing matches', async () => {
    await seed('a', 'Koshari', 'Buy lentils', { at: '2026-12-02T00:00:00Z' });
    await seed('b', 'Report', 'quarterly numbers', {
      at: '2026-12-01T00:00:00Z',
    });
    await eventually(() => expect(rowIds()).toHaveLength(2));

    await typeInto('note-search', 'lentils');
    await eventually(() => expect(rowIds()).toEqual(['note-row-Koshari']));

    await typeInto('note-search', 'zebra');
    await eventually(() => expect(byTestId('notes-no-results')).not.toBeNull());
    expect(rowIds()).toEqual([]);
  });

  it('filters by Folder, and by a Tag that spans Folders', async () => {
    await seed('a', 'Koshari', '', {
      folder: 'f1',
      tags: ['cooking', 'family'],
      at: '2026-12-03T00:00:00Z',
    });
    await seed('b', 'Report', '', {
      folder: 'f2',
      tags: ['family'],
      at: '2026-12-02T00:00:00Z',
    });
    await seed('c', 'Loose', '', { at: '2026-12-01T00:00:00Z' });
    await eventually(() =>
      expect(byTestId('notes-filter-tag-family')).not.toBeNull(),
    );

    await press('notes-filter-folder-Recipes');
    await eventually(() => expect(rowIds()).toEqual(['note-row-Koshari']));

    await press('notes-filter-tag-family');
    await eventually(() =>
      expect(rowIds()).toEqual(['note-row-Koshari', 'note-row-Report']),
    );

    await press('notes-filter-all');
    await eventually(() => expect(rowIds()).toHaveLength(3));
  });

  it('creates a Note from the editor with its Folder, Tags and pin', async () => {
    await press('note-new');
    await eventually(() => expect(byTestId('note-title')).not.toBeNull());

    await typeInto('note-title', 'Koshari');
    await press('note-folder');
    await press('note-folder-option-f1');
    await typeInto('note-tags', 'cooking, family');
    await press('note-pin');
    await typeInto('note-body', 'Rice and lentils');
    await press('note-save');

    await eventually(() => expect(byTestId('note-row-Koshari')).not.toBeNull());
    const [created] = await notesOf();
    expect(created).toMatchObject({
      title: 'Koshari',
      body: 'Rice and lentils',
      folder_id: 'f1',
      tags: '["cooking","family"]',
      pinned: 1,
    });
    expect(byTestId('note-pinned-Koshari')).not.toBeNull();
  });

  it('turns the current line into a checklist item with the checklist button', async () => {
    await press('note-new');
    await eventually(() => expect(byTestId('note-body')).not.toBeNull());

    await typeInto('note-body', 'Buy lentils');
    await press('note-format-check');

    expect((byTestId('note-body') as HTMLTextAreaElement).value).toBe(
      '- [ ] Buy lentils',
    );
  });

  it('ticks a checklist item in View mode and saves the line as done', async () => {
    await seed('a', 'Koshari', 'Plan\n- [ ] Buy lentils', {
      at: '2026-12-01T00:00:00Z',
    });
    await eventually(() => expect(byTestId('note-row-Koshari')).not.toBeNull());

    await press('note-row-Koshari');
    await eventually(() => expect(byTestId('note-check-1')).not.toBeNull());
    await press('note-check-1');

    await eventually(async () =>
      expect((await notesOf())[0]?.body).toBe('Plan\n- [x] Buy lentils'),
    );
  });

  it('saves only the body on a tick, leaving an unsaved title edit to Save or Cancel', async () => {
    await seed('a', 'Koshari', 'Plan\n- [ ] Buy lentils', {
      at: '2026-12-01T00:00:00Z',
    });
    await eventually(() => expect(byTestId('note-row-Koshari')).not.toBeNull());

    await press('note-row-Koshari');
    await eventually(() => expect(byTestId('note-check-1')).not.toBeNull());
    await typeInto('note-title', 'Not saved');
    await press('note-check-1');

    await eventually(async () =>
      expect((await notesOf())[0]?.body).toBe('Plan\n- [x] Buy lentils'),
    );
    expect((await notesOf())[0]?.title).toBe('Koshari');
  });

  it('shows an image line as an Attachment image, which is loading or failed without a backend', async () => {
    await seed('a', 'Board', 'Look\n![](attachment:att1)\n', {
      at: '2026-12-01T00:00:00Z',
    });
    await eventually(() => expect(byTestId('note-row-Board')).not.toBeNull());

    await press('note-row-Board');

    await eventually(() => expect(byTestId('note-image-att1')).not.toBeNull());
    expect(byTestId('note-image-att1')?.textContent).toMatch(
      /Loading image|Couldn't load this image/,
    );
  });

  it('adds an image to a new Note once, keeping the text typed and saved during the upload', async () => {
    await press('note-new');
    await eventually(() => expect(byTestId('note-body')).not.toBeNull());
    await typeInto('note-title', 'Board');
    await typeInto('note-body', 'Look');

    await press('note-add-image');
    await eventually(async () => expect(await notesOf()).toHaveLength(1));
    await typeInto('note-title', 'Board 2');
    await typeInto('note-body', 'Look closer');
    await press('note-save');
    // The hook starts the upload only after its own database reads, which a loaded machine delays.
    await eventually(() => expect(finishUpload).toBeDefined());
    await act(async () => finishUpload?.());

    await eventually(async () =>
      expect((await notesOf())[0]?.body).toMatch(
        /^Look closer\n!\[\]\(attachment:[^)]+\)/,
      ),
    );
    const saved = await notesOf();
    expect(saved).toHaveLength(1);
    expect(saved[0]?.title).toBe('Board 2');
  });

  it('creates a Folder from its sheet, and renames the selected one', async () => {
    await press('folder-new');
    await eventually(() => expect(byTestId('folder-name')).not.toBeNull());
    await typeInto('folder-name', 'Home');
    await press('folder-save');
    await eventually(() =>
      expect(byTestId('notes-filter-folder-Home')).not.toBeNull(),
    );

    await press('notes-filter-folder-Home');
    await press('folder-rename');
    await eventually(() => expect(byTestId('folder-name')).not.toBeNull());
    await typeInto('folder-name', 'House');
    await press('folder-save');

    await eventually(async () =>
      expect(
        (
          await db.getAll<{ name: string }>(
            'SELECT name FROM folders ORDER BY position',
          )
        ).map((f) => f.name),
      ).toEqual(['Recipes', 'Work', 'House']),
    );
  });
});
