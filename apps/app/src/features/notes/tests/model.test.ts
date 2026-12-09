import { describe, expect, it } from 'vitest';
import {
  addImage,
  allTags,
  applyFormat,
  draftProblem,
  filterNotes,
  noteTags,
  parseTagInput,
  parseBody,
  plainText,
  searchNotes,
  sortNotes,
  toggleCheck,
} from '../model';
import type { NoteRecord } from '../model';

let n = 0;
function note(fields: Partial<NoteRecord>): NoteRecord {
  n += 1;
  return {
    id: `note-${n}`,
    user_id: 'u',
    folder_id: null,
    title: '',
    body: '',
    tags: '[]',
    pinned: 0,
    version: 1,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    ...fields,
  };
}

describe('parseBody', () => {
  it('reads headings, bullets, checklist items, images and paragraphs, one block per line', () => {
    const body = [
      '# Groceries',
      '## Friday',
      '- Rice',
      '- [ ] Milk',
      '- [x] **Bread**',
      '![Board](attachment:a1)',
      'Plain *text*',
      '',
    ].join('\n');
    expect(parseBody(body)).toEqual([
      { kind: 'heading', level: 1, spans: [{ text: 'Groceries' }] },
      { kind: 'heading', level: 2, spans: [{ text: 'Friday' }] },
      { kind: 'bullet', spans: [{ text: 'Rice' }] },
      { kind: 'check', line: 3, checked: false, spans: [{ text: 'Milk' }] },
      {
        kind: 'check',
        line: 4,
        checked: true,
        spans: [{ text: 'Bread', bold: true }],
      },
      { kind: 'image', attachmentId: 'a1', alt: 'Board' },
      {
        kind: 'paragraph',
        spans: [{ text: 'Plain ' }, { text: 'text', italic: true }],
      },
    ]);
  });

  it('keeps a blank line between blocks', () => {
    expect(parseBody('a\n\nb').map((b) => b.kind)).toEqual([
      'paragraph',
      'blank',
      'paragraph',
    ]);
  });

  it('keeps unbalanced markers as text', () => {
    expect(parseBody('2 * 3 = 6 and **open')).toEqual([
      { kind: 'paragraph', spans: [{ text: '2 * 3 = 6 and **open' }] },
    ]);
    // The second star of an unclosed ** never opens italic.
    expect(parseBody('**open* x')).toEqual([
      { kind: 'paragraph', spans: [{ text: '**open* x' }] },
    ]);
  });

  it('nests bold inside italic and italic inside bold, and keeps adjacent runs apart', () => {
    expect(parseBody('*a **b** c*')).toEqual([
      {
        kind: 'paragraph',
        spans: [
          { text: 'a ', italic: true },
          { text: 'b', bold: true, italic: true },
          { text: ' c', italic: true },
        ],
      },
    ]);
    expect(parseBody('**a *b* c**')).toEqual([
      {
        kind: 'paragraph',
        spans: [
          { text: 'a ', bold: true },
          { text: 'b', italic: true, bold: true },
          { text: ' c', bold: true },
        ],
      },
    ]);
    expect(parseBody('**a** *b*')).toEqual([
      {
        kind: 'paragraph',
        spans: [
          { text: 'a', bold: true },
          { text: ' ' },
          { text: 'b', italic: true },
        ],
      },
    ]);
  });

  it('reads an empty body as one blank line', () => {
    expect(parseBody('')).toEqual([{ kind: 'blank' }]);
  });
});

describe('toggleCheck', () => {
  it('ticks and unticks one checklist item, leaving every other line as it was', () => {
    const body = '- [ ] Milk\n- [x] Bread\nText';
    expect(toggleCheck(body, 0)).toBe('- [x] Milk\n- [x] Bread\nText');
    expect(toggleCheck(body, 1)).toBe('- [ ] Milk\n- [ ] Bread\nText');
  });

  it('changes nothing on a line that is not a checklist item', () => {
    expect(toggleCheck('Text\n- Rice', 1)).toBe('Text\n- Rice');
    expect(toggleCheck('Text', 5)).toBe('Text');
  });
});

describe('applyFormat', () => {
  it('wraps the selection in bold or italic markers and keeps it selected', () => {
    expect(applyFormat('buy milk', { start: 4, end: 8 }, 'bold')).toEqual({
      body: 'buy **milk**',
      selection: { start: 6, end: 10 },
    });
    expect(applyFormat('buy milk', { start: 4, end: 8 }, 'italic')).toEqual({
      body: 'buy *milk*',
      selection: { start: 5, end: 9 },
    });
  });

  it('turns the line the cursor is on into a heading, bullet or checklist item', () => {
    const body = 'one\ntwo';
    expect(applyFormat(body, { start: 5, end: 5 }, 'heading').body).toBe(
      'one\n# two',
    );
    expect(applyFormat(body, { start: 1, end: 1 }, 'bullet').body).toBe(
      '- one\ntwo',
    );
    expect(applyFormat(body, { start: 7, end: 7 }, 'check')).toEqual({
      body: 'one\n- [ ] two',
      selection: { start: 13, end: 13 },
    });
  });

  it('replaces a line format rather than stacking a second one', () => {
    expect(applyFormat('- milk', { start: 0, end: 0 }, 'check').body).toBe(
      '- [ ] milk',
    );
    expect(applyFormat('# milk', { start: 0, end: 0 }, 'bullet').body).toBe(
      '- milk',
    );
  });

  it('formats the first line when the body starts with a blank one', () => {
    expect(applyFormat('\nmilk', { start: 0, end: 0 }, 'bullet').body).toBe(
      '- \nmilk',
    );
  });
});

describe('addImage', () => {
  it('places the image on a line of its own at the end of the body', () => {
    expect(addImage('Text', 'a1')).toBe('Text\n![](attachment:a1)\n');
    expect(addImage('Text\n', 'a1')).toBe('Text\n![](attachment:a1)\n');
    expect(addImage('', 'a1')).toBe('![](attachment:a1)\n');
  });
});

describe('plainText', () => {
  it('drops the markers, keeping the words', () => {
    expect(
      plainText('# Shop\n- [ ] **Milk**\n![x](attachment:a)\n*soon*'),
    ).toBe('Shop\nMilk\n\nsoon');
  });
});

describe('searchNotes', () => {
  const notes = [
    note({ title: 'Weekly groceries', body: '- [ ] Lentils' }),
    note({ title: 'Koshari', body: 'Serves **six** with crispy onions' }),
    note({ title: 'Report', body: 'Numbers for the quarter' }),
  ];

  it('finds a Note by any word in its title or body, ignoring case and markers', () => {
    expect(searchNotes(notes, 'LENTILS').map((x) => x.title)).toEqual([
      'Weekly groceries',
    ]);
    expect(searchNotes(notes, 'six').map((x) => x.title)).toEqual(['Koshari']);
    expect(searchNotes(notes, 'report').map((x) => x.title)).toEqual([
      'Report',
    ]);
  });

  it('matches part of a word, so a Note is found while the word is typed', () => {
    expect(searchNotes(notes, 'cris').map((x) => x.title)).toEqual(['Koshari']);
    expect(searchNotes(notes, 'onion').map((x) => x.title)).toEqual([
      'Koshari',
    ]);
  });

  it('needs every word of the query', () => {
    expect(searchNotes(notes, 'crispy six').map((x) => x.title)).toEqual([
      'Koshari',
    ]);
    expect(searchNotes(notes, 'crispy lentils')).toEqual([]);
  });

  it('finds an Arabic word written joined to و ("and")', () => {
    const arabic = [note({ title: 'مشتريات', body: 'أرز وعدس' })];
    expect(searchNotes(arabic, 'عدس')).toHaveLength(1);
  });

  it('keeps every Note for an empty query', () => {
    expect(searchNotes(notes, '  ')).toHaveLength(3);
  });
});

describe('sortNotes', () => {
  it('puts pinned Notes first, then the most recently changed', () => {
    const old = note({ title: 'old', updated_at: '2026-12-01T00:00:00Z' });
    const recent = note({
      title: 'recent',
      updated_at: '2026-12-05T00:00:00Z',
    });
    const pinned = note({
      title: 'pinned',
      pinned: 1,
      updated_at: '2026-11-01T00:00:00Z',
    });
    expect(sortNotes([old, recent, pinned]).map((x) => x.title)).toEqual([
      'pinned',
      'recent',
      'old',
    ]);
  });
});

describe('Tags and Folders', () => {
  const a = note({ folder_id: 'f1', tags: '["work","Ideas"]' });
  const b = note({ folder_id: 'f2', tags: '["ideas"]' });
  const c = note({ folder_id: null, tags: 'not json' });

  it('reads a Note’s Tags, and none from text that is not a list', () => {
    expect(noteTags(a)).toEqual(['work', 'Ideas']);
    expect(noteTags(c)).toEqual([]);
  });

  it('lists every Tag once, in name order', () => {
    expect(allTags([a, b, c])).toEqual(['Ideas', 'work']);
  });

  it('groups Notes by Folder, and by Tag across Folders', () => {
    expect(filterNotes([a, b, c], { kind: 'all' })).toHaveLength(3);
    expect(filterNotes([a, b, c], { kind: 'folder', id: 'f1' })).toEqual([a]);
    expect(filterNotes([a, b, c], { kind: 'tag', name: 'IDEAS' })).toEqual([
      a,
      b,
    ]);
  });
});

describe('a draft the backend accepts', () => {
  const draft = { title: 'Koshari', body: 'Rice', tags: ['cooking'] };

  it('reads typed Tags once each, keeping the first spelling of a name in another case', () => {
    expect(parseTagInput(' cooking, , Family,family ,FAMILY')).toEqual([
      'cooking',
      'Family',
    ]);
  });

  it('passes a draft within the limits', () => {
    expect(draftProblem(draft)).toBeNull();
    const twenty = Array.from({ length: 20 }, (_, i) => `t${i}`);
    expect(
      draftProblem({ ...draft, title: 'x'.repeat(500), tags: twenty }),
    ).toBeNull();
    expect(draftProblem({ ...draft, tags: ['x'.repeat(50)] })).toBeNull();
  });

  it('refuses 21 Tags, a 51-character Tag, a 501-character title and an over-long body', () => {
    const many = Array.from({ length: 21 }, (_, i) => `t${i}`);
    expect(draftProblem({ ...draft, tags: many })).toBe('notes.tooManyTags');
    expect(draftProblem({ ...draft, tags: ['x'.repeat(51)] })).toBe(
      'notes.tagTooLong',
    );
    expect(draftProblem({ ...draft, title: 'x'.repeat(501) })).toBe(
      'notes.titleTooLong',
    );
    expect(draftProblem({ ...draft, body: 'x'.repeat(100_001) })).toBe(
      'notes.bodyTooLong',
    );
  });
});
