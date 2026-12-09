import type { FolderRecord, NoteRecord } from '../../core/sync';

export type { FolderRecord, NoteRecord };

// A Note's body is the Markdown subset of ADR 0020, one block per line: `# ` and `## ` headings,
// `- ` bullets, `- [ ] ` and `- [x] ` checklist items, `![alt](attachment:<id>)` image lines, and
// paragraphs; inside a line, `**bold**` and `*italic*`.

export type Span = { text: string; bold?: true; italic?: true };

export type Block =
  | { kind: 'heading'; level: 1 | 2; spans: Span[] }
  | { kind: 'bullet'; spans: Span[] }
  | { kind: 'check'; line: number; checked: boolean; spans: Span[] }
  | { kind: 'image'; attachmentId: string; alt: string }
  | { kind: 'paragraph'; spans: Span[] }
  | { kind: 'blank' };

const IMAGE = /^!\[([^\]]*)\]\(attachment:([^)\s]+)\)\s*$/;
const CHECK = /^- \[( |x|X)\] /;
const HEADING = /^(#{1,2}) /;
const BULLET = /^- /;
// The marker a line starts with, replaced rather than stacked by a line format.
const LINE_MARKER = /^(?:#{1,2} |- \[(?: |x|X)\] |- )/;

/** The words of a line with its bold and italic runs; an unclosed marker stays as text. */
export function parseSpans(line: string): Span[] {
  const spans: Span[] = [];
  // A marker opens and closes against a word, so `2 * 3` stays text. A single `*` is never half of a `**`,
  // so `*a **b** c*` is italic around bold; what a marker holds is parsed again, for the marker inside.
  const pattern =
    /\*\*(\S(?:.*?\S)?)\*\*|(?<!\*)\*(?!\*)([^\s*](?:.*?[^\s*])?)\*(?!\*)/g;
  let last = 0;
  for (let m = pattern.exec(line); m; m = pattern.exec(line)) {
    if (m.index > last) spans.push({ text: line.slice(last, m.index) });
    const style: Omit<Span, 'text'> =
      m[1] !== undefined ? { bold: true } : { italic: true };
    spans.push(
      ...parseSpans(m[1] ?? m[2]!).map((span) => ({ ...span, ...style })),
    );
    last = m.index + m[0].length;
  }
  if (last < line.length) spans.push({ text: line.slice(last) });
  return spans;
}

export function parseBody(body: string): Block[] {
  const lines = body.split('\n');
  // A body ending in a newline has no blank line after it.
  if (lines.length > 1 && lines.at(-1) === '') lines.pop();
  return lines.map((line, index): Block => {
    if (line.trim() === '') return { kind: 'blank' };
    const image = IMAGE.exec(line);
    if (image)
      return { kind: 'image', alt: image[1]!, attachmentId: image[2]! };
    const check = CHECK.exec(line);
    if (check)
      return {
        kind: 'check',
        line: index,
        checked: check[1] !== ' ',
        spans: parseSpans(line.slice(check[0].length)),
      };
    const heading = HEADING.exec(line);
    if (heading)
      return {
        kind: 'heading',
        level: heading[1]!.length as 1 | 2,
        spans: parseSpans(line.slice(heading[0].length)),
      };
    if (BULLET.test(line))
      return { kind: 'bullet', spans: parseSpans(line.slice(2)) };
    return { kind: 'paragraph', spans: parseSpans(line) };
  });
}

/** Ticks or unticks the checklist item on `line` (0-based); any other line is left as it is. */
export function toggleCheck(body: string, line: number): string {
  const lines = body.split('\n');
  const target = lines[line];
  const check = target === undefined ? null : CHECK.exec(target);
  if (!target || !check) return body;
  lines[line] =
    `- [${check[1] === ' ' ? 'x' : ' '}] ${target.slice(check[0].length)}`;
  return lines.join('\n');
}

export type Format = 'bold' | 'italic' | 'heading' | 'bullet' | 'check';
export type Selection = { start: number; end: number };

/**
 * Applies a toolbar format at the editor's selection: bold and italic wrap the selected text, and
 * heading, bullet and checklist replace the marker of the line the selection starts on.
 */
export function applyFormat(
  body: string,
  selection: Selection,
  format: Format,
): { body: string; selection: Selection } {
  const { start, end } = selection;
  if (format === 'bold' || format === 'italic') {
    const mark = format === 'bold' ? '**' : '*';
    return {
      body: `${body.slice(0, start)}${mark}${body.slice(start, end)}${mark}${body.slice(end)}`,
      selection: { start: start + mark.length, end: end + mark.length },
    };
  }
  // lastIndexOf reads a negative start as 0, which would find a newline at 0 for a caret before it.
  const lineStart = start === 0 ? 0 : body.lastIndexOf('\n', start - 1) + 1;
  const rest = body.slice(lineStart);
  const old = LINE_MARKER.exec(rest)?.[0] ?? '';
  const marker = { heading: '# ', bullet: '- ', check: '- [ ] ' }[format];
  const shift = marker.length - old.length;
  return {
    body: body.slice(0, lineStart) + marker + rest.slice(old.length),
    selection: {
      start: Math.max(lineStart, start + shift),
      end: Math.max(lineStart, end + shift),
    },
  };
}

/** The body with an Attachment's image on a line of its own at the end, where it shows inline. */
export function addImage(body: string, attachmentId: string): string {
  const line = `![](attachment:${attachmentId})\n`;
  if (body === '') return line;
  return body.endsWith('\n') ? body + line : `${body}\n${line}`;
}

/** The body's words without markers: what search reads and a Note's preview shows. */
export function plainText(body: string): string {
  return parseBody(body)
    .map((block) =>
      block.kind === 'blank' || block.kind === 'image'
        ? ''
        : block.spans.map((s) => s.text).join(''),
    )
    .join('\n');
}

const words = (text: string) =>
  text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * The Notes that hold every word of the query inside a word of their title or body, ignoring case
 * and markers. Inside, not only at the start, because Arabic joins و ("and") and ال ("the") to the
 * word after them. Search runs on the device, over the Notes it holds.
 */
export function searchNotes(notes: NoteRecord[], query: string): NoteRecord[] {
  const wanted = words(query);
  if (wanted.length === 0) return notes;
  return notes.filter((note) => {
    const have = words(`${note.title ?? ''}\n${plainText(note.body ?? '')}`);
    return wanted.every((w) => have.some((h) => h.includes(w)));
  });
}

/** Pinned Notes first, then the most recently changed. */
export function sortNotes(notes: NoteRecord[]): NoteRecord[] {
  return [...notes].sort(
    (a, b) =>
      (b.pinned ?? 0) - (a.pinned ?? 0) ||
      (b.updated_at ?? '').localeCompare(a.updated_at ?? ''),
  );
}

/** A Note's Tags; none when its tags column holds anything but a list of names. */
export function noteTags(note: NoteRecord): string[] {
  try {
    const tags: unknown = JSON.parse(note.tags ?? '[]');
    return Array.isArray(tags)
      ? tags.filter((t): t is string => typeof t === 'string')
      : [];
  } catch {
    return [];
  }
}

/**
 * Every Tag on any Note once, the first spelling kept, in name order. The backend merges spellings within
 * one Note's Tags; this merges them across Notes for the filter, so it changes only what the list shows.
 */
export function allTags(notes: NoteRecord[]): string[] {
  const seen = new Map<string, string>();
  for (const note of notes)
    for (const tag of noteTags(note))
      if (!seen.has(tag.toLowerCase())) seen.set(tag.toLowerCase(), tag);
  return [...seen.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' }),
  );
}

export type NoteFilter =
  | { kind: 'all' }
  | { kind: 'folder'; id: string }
  | { kind: 'tag'; name: string };

/** The Notes in one Folder, or with one Tag across every Folder. */
export function filterNotes(
  notes: NoteRecord[],
  filter: NoteFilter,
): NoteRecord[] {
  if (filter.kind === 'folder')
    return notes.filter((n) => n.folder_id === filter.id);
  if (filter.kind === 'tag') {
    const name = filter.name.toLowerCase();
    return notes.filter((n) =>
      noteTags(n).some((t) => t.toLowerCase() === name),
    );
  }
  return notes;
}

/**
 * The Tags typed in the editor's Tags field: comma-separated, trimmed, empty ones dropped, and a name
 * repeated in another case kept once in its first spelling, as the backend keeps it.
 */
export function parseTagInput(text: string): string[] {
  const kept = new Map<string, string>();
  for (const raw of text.split(',')) {
    const name = raw.trim();
    if (name !== '' && !kept.has(name.toLowerCase()))
      kept.set(name.toLowerCase(), name);
  }
  return [...kept.values()];
}

// The backend's limits on a Note (validNoteTitle, validBody, validTags), held here too so the editor
// refuses a draft before writing it: a change the backend rejects loses every field saved with it.
const DRAFT_LIMITS = {
  'notes.titleTooLong': 500,
  'notes.bodyTooLong': 100_000,
  'notes.tooManyTags': 20,
  'notes.tagTooLong': 50,
} as const;

export type DraftProblem = keyof typeof DRAFT_LIMITS;

/** The limit a draft problem names, for its message. */
export const draftLimit = (problem: DraftProblem): number =>
  DRAFT_LIMITS[problem];

const length = (text: string) => [...text].length;

/** The first limit the draft breaks, or null when the backend will take it. */
export function draftProblem(draft: {
  title: string;
  body: string;
  tags: string[];
}): DraftProblem | null {
  if (length(draft.title.trim()) > DRAFT_LIMITS['notes.titleTooLong'])
    return 'notes.titleTooLong';
  if (length(draft.body) > DRAFT_LIMITS['notes.bodyTooLong'])
    return 'notes.bodyTooLong';
  if (draft.tags.length > DRAFT_LIMITS['notes.tooManyTags'])
    return 'notes.tooManyTags';
  if (draft.tags.some((t) => length(t) > DRAFT_LIMITS['notes.tagTooLong']))
    return 'notes.tagTooLong';
  return null;
}
