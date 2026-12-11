// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deviceLanguage,
  deviceTimeZone,
  localDay,
  localeFormat,
} from '../../i18n';
import { I18nProvider } from '../../i18n/I18nProvider';
import { useDatabase } from '../../sync';
import { SyncProvider } from '../../sync/SyncProvider';
import { DatePicker, Field, QuickAdd, TimePicker } from '../index';

vi.mock('expo', () => ({ reloadAppAsync: vi.fn(async () => {}) }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let unmount: (() => Promise<void>) | undefined;

// Attached to the document, so a focus call lands and `document.activeElement` answers.
async function render(element: ReactNode) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(element));
  unmount = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return container;
}

afterEach(async () => {
  await unmount?.();
  unmount = undefined;
});

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`) as HTMLElement;
const click = (el: HTMLElement) => act(async () => el.click());
const press = (key: string) =>
  act(async () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });
const typeInto = (el: HTMLElement, text: string) =>
  act(async () => {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((el) => el.textContent);

let db: ReturnType<typeof useDatabase>;
function Db() {
  db = useDatabase();
  return null;
}
const withPreferences = (element: ReactNode) => (
  <SyncProvider>
    <I18nProvider>
      <Db />
      {element}
    </I18nProvider>
  </SyncProvider>
);
const setPreferences = async (language: string, firstDay: number) => {
  await db.execute('DELETE FROM preferences');
  await db.execute(
    `INSERT INTO preferences (id, language, time_zone, first_day_of_week, version) VALUES ('p1', '${language}', 'UTC', ${firstDay}, 1)`,
  );
};

const deviceFormat = localeFormat({
  language: deviceLanguage(),
  timeZone: 'UTC',
  hijri: false,
  hijriAdjustment: 0,
  firstDay: 1,
});

describe('DatePicker', () => {
  const open = async (
    value: string | null = '2026-12-09',
    onChange = vi.fn(),
  ) => {
    await render(
      <DatePicker
        label="Due date"
        value={value}
        onChange={onChange}
        testID="d"
      />,
    );
    await click(byTestId('d'));
    return onChange;
  };

  it('starts its week on the first day of week Preference', async () => {
    await render(
      withPreferences(
        <DatePicker
          label="Due date"
          value="2026-12-09"
          onChange={vi.fn()}
          testID="d"
        />,
      ),
    );
    await setPreferences('en', 6);
    await click(byTestId('d'));
    await vi.waitFor(() =>
      expect(texts('[role="columnheader"]')).toEqual([
        'Sa',
        'Su',
        'Mo',
        'Tu',
        'We',
        'Th',
        'Fr',
      ]),
    );
    // December 2026 begins on a Tuesday: a Saturday start fills the first week from 28 November.
    expect(
      document.querySelector('[role="gridcell"]')?.getAttribute('data-testid'),
    ).toBe('d-day-2026-11-28');

    await db.execute('UPDATE preferences SET first_day_of_week = 1');
    await vi.waitFor(() =>
      expect(texts('[role="columnheader"]')[0]).toBe('Mo'),
    );
  });

  it('reads right to left in Arabic, with Arabic names and digits', async () => {
    await render(
      withPreferences(
        <DatePicker
          label="التاريخ"
          value="2026-12-09"
          onChange={vi.fn()}
          testID="d"
        />,
      ),
    );
    await setPreferences('ar', 6);
    await click(byTestId('d'));
    await vi.waitFor(() =>
      expect(document.querySelector('[dir="rtl"]')).not.toBeNull(),
    );
    await vi.waitFor(() =>
      expect(
        texts('[role="columnheader"]').every((n) => /^[؀-ۿ]$/.test(n ?? '')),
      ).toBe(true),
    );
    expect(byTestId('d-day-2026-12-09').textContent).toBe('٩');

    act(() => byTestId('d-day-2026-12-09').focus());
    await press('ArrowLeft');
    expect(document.activeElement).toBe(byTestId('d-day-2026-12-10'));
  });

  it('moves focus with the arrow, Home, End and Page keys, leaving one day in the tab order', async () => {
    await open();
    // The default week starts on Monday: 9 December 2026 is a Wednesday.
    const tabbable = () => [
      ...document.querySelectorAll('[role="gridcell"][tabindex="0"]'),
    ];
    expect(tabbable().map((el) => el.getAttribute('data-testid'))).toEqual([
      'd-day-2026-12-09',
    ]);

    act(() => byTestId('d-day-2026-12-09').focus());
    const expectFocus = (iso: string) =>
      expect(document.activeElement).toBe(byTestId(`d-day-${iso}`));
    await press('ArrowRight');
    expectFocus('2026-12-10');
    await press('ArrowDown');
    expectFocus('2026-12-17');
    await press('Home');
    expectFocus('2026-12-14');
    await press('End');
    expectFocus('2026-12-20');
    await press('ArrowUp');
    await press('ArrowLeft');
    expectFocus('2026-12-12');
    await press('PageDown');
    expectFocus('2027-01-12');
    expect(byTestId('d-month').textContent).toBe(
      deviceFormat.monthYear('2027-01-12'),
    );
    await press('PageUp');
    await press('PageUp');
    expectFocus('2026-11-12');
    expect(byTestId('d-month').textContent).toBe(
      deviceFormat.monthYear('2026-11-12'),
    );
  });

  it('shows the next month when an arrow key moves past the last day', async () => {
    await open('2026-12-31');
    act(() => byTestId('d-day-2026-12-31').focus());
    await press('ArrowRight');
    expect(document.activeElement).toBe(byTestId('d-day-2027-01-01'));
    expect(byTestId('d-month').textContent).toBe(
      deviceFormat.monthYear('2027-01-01'),
    );
  });

  it('changes month from the header buttons', async () => {
    await open();
    await click(byTestId('d-next'));
    expect(byTestId('d-month').textContent).toBe(
      deviceFormat.monthYear('2027-01-01'),
    );
    await click(byTestId('d-prev'));
    await click(byTestId('d-prev'));
    expect(byTestId('d-month').textContent).toBe(
      deviceFormat.monthYear('2026-11-01'),
    );
  });

  it('commits the chosen day on Done, by click or by Enter', async () => {
    const onChange = await open();
    await click(byTestId('d-day-2026-12-15'));
    expect(onChange).not.toHaveBeenCalled();
    await click(byTestId('d-done'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-12-15');
    // The Modal keeps its content on screen until its slide-out ends, which the test DOM never fires.
    expect(byTestId('d').getAttribute('aria-expanded')).toBe('false');

    await click(byTestId('d'));
    act(() => byTestId('d-day-2026-12-09').focus());
    await press('ArrowRight');
    await press('Enter');
    await click(byTestId('d-done'));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-10');
  });

  it('calls nothing on Cancel', async () => {
    const onChange = await open();
    await click(byTestId('d-day-2026-12-15'));
    await click(byTestId('d-cancel'));
    expect(onChange).not.toHaveBeenCalled();
    expect(byTestId('d').getAttribute('aria-expanded')).toBe('false');
  });

  it("ends in its own Cancel and Done, in place of the sheet's close button", async () => {
    await open();
    expect(byTestId('d-cancel')).not.toBeNull();
    expect(byTestId('sheet-close')).toBeNull();
  });

  it('clears the date with No date, and sets today from the Today chip', async () => {
    const onChange = await open();
    await click(byTestId('d-none'));
    await click(byTestId('d-done'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);

    await click(byTestId('d'));
    await click(byTestId('d-today'));
    await click(byTestId('d-done'));
    expect(onChange).toHaveBeenLastCalledWith(
      localDay(deviceTimeZone(), new Date()),
    );
  });

  it('names the grid, the selected day, today and each date for a screen reader', async () => {
    const today = localDay(deviceTimeZone(), new Date());
    await open(today);
    expect(byTestId('d-grid').getAttribute('role')).toBe('grid');
    const day = byTestId(`d-day-${today}`);
    expect(day.getAttribute('aria-selected')).toBe('true');
    expect(day.getAttribute('aria-current')).toBe('date');
    expect(day.getAttribute('aria-label')).toBe(deviceFormat.day(today));
    const other = byTestId(`d-day-${today.slice(0, 8)}01`);
    expect(other.getAttribute('aria-selected')).toBe('false');
    expect(other.getAttribute('aria-current')).toBeNull();
    expect(byTestId('d-month').getAttribute('aria-live')).toBe('polite');
  });
});

describe('TimePicker', () => {
  it('opens a list named by its label, which its field controls', async () => {
    await render(
      <TimePicker
        label="Due time"
        value={null}
        onChange={vi.fn()}
        testID="t"
      />,
    );
    await click(byTestId('t'));
    const list = document.getElementById(
      byTestId('t').getAttribute('aria-controls') ?? '',
    );
    expect(list?.getAttribute('role')).toBe('listbox');
    expect(list?.getAttribute('aria-label')).toBe('Due time');
  });

  it('lists No time and every half hour, choosing one', async () => {
    const onChange = vi.fn();
    await render(
      <TimePicker
        label="Due time"
        value={null}
        onChange={onChange}
        testID="t"
      />,
    );
    await click(byTestId('t'));
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    // A selected option also carries a check glyph, a private-use character.
    const labels = texts('[role="option"]').map((s) =>
      (s ?? '').replace(/\p{Co}/gu, ''),
    );
    expect(labels).toHaveLength(49);
    expect(labels.slice(0, 3)).toEqual(['No time', '00:00', '00:30']);
    expect(labels.at(-1)).toBe('23:30');

    await click(byTestId('t-option-07:00'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('07:00');
    await click(byTestId('t'));
    await click(byTestId('t-option-'));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('writes the times in Arabic digits in Arabic', async () => {
    await render(
      withPreferences(
        <TimePicker
          label="الوقت"
          value="07:00"
          onChange={vi.fn()}
          testID="t"
        />,
      ),
    );
    await setPreferences('ar', 6);
    await vi.waitFor(() =>
      expect(byTestId('t').textContent).toContain('٠٧:٠٠'),
    );
    await click(byTestId('t'));
    expect(byTestId('t-option-07:00').textContent).toContain('٠٧:٠٠');
    expect(byTestId('t-option-').textContent).toContain('بلا وقت');
  });

  it('shows and lists a stored time between the half hours', async () => {
    await render(
      withPreferences(
        <TimePicker
          label="الوقت"
          value="07:15"
          onChange={vi.fn()}
          testID="t"
        />,
      ),
    );
    await setPreferences('ar', 6);
    await vi.waitFor(() =>
      expect(byTestId('t').textContent).toContain('٠٧:١٥'),
    );
    await click(byTestId('t'));
    const values = [...document.querySelectorAll('[role="option"]')].map((o) =>
      o.getAttribute('data-testid'),
    );
    expect(values.slice(15, 18)).toEqual([
      't-option-07:00',
      't-option-07:15',
      't-option-07:30',
    ]);
  });

  it('opens and chooses from the keyboard', async () => {
    // react-native-web presses on Enter's keydown and keyup together.
    const enter = () =>
      act(async () => {
        for (const type of ['keydown', 'keyup'])
          document.activeElement?.dispatchEvent(
            new KeyboardEvent(type, { key: 'Enter', bubbles: true }),
          );
      });
    const onChange = vi.fn();
    await render(
      <TimePicker
        label="Due time"
        value={null}
        onChange={onChange}
        testID="t"
      />,
    );
    const field = byTestId('t');
    act(() => field.focus());
    await enter();
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    const option = byTestId('t-option-07:00');
    act(() => option.focus());
    await enter();
    expect(onChange).toHaveBeenCalledExactlyOnceWith('07:00');
  });
});

describe('Field with multiline', () => {
  // The growth itself is the browser's, so e2e/kit.spec.ts measures it; this pins what asks for it.
  it('sizes to its content between its least and greatest height', async () => {
    await render(<Field label="Notes" multiline testID="n" />);
    const style = byTestId('n').getAttribute('style') ?? '';
    expect(style).toContain('field-sizing: content');
    expect(style).toContain('min-height: 88px');
    expect(style).toContain('max-height: 220px');
  });

  it('writes with sentence capitals and autocorrect, as a one-line field does not', async () => {
    await render(
      <>
        <Field label="Notes" multiline testID="n" />
        <Field label="Email" testID="e" />
      </>,
    );
    expect(byTestId('n').getAttribute('autocapitalize')).toBe('sentences');
    expect(byTestId('n').getAttribute('autocorrect')).toBe('on');
    expect(byTestId('e').getAttribute('autocapitalize')).toBe('none');
    expect(byTestId('e').getAttribute('autocorrect')).toBe('off');
  });
});

describe('Field with hideLabel and suffix', () => {
  it('drops the caption but keeps the label as the input’s accessible name, with `hideLabel`', async () => {
    await render(<Field label="Add a Subtask" hideLabel testID="h" />);
    expect(byTestId('h').getAttribute('aria-label')).toBe('Add a Subtask');
    expect(texts('*')).not.toContain('Add a Subtask');
    await unmount?.();
    await render(<Field label="Add a Subtask" testID="h" />);
    expect(texts('*')).toContain('Add a Subtask');
  });

  it('shows a muted unit after the input, which then sizes to its content', async () => {
    await render(
      <>
        <Field label="Every" suffix="days" value="2" testID="e" />
        <Field label="Plain" testID="p" />
      </>,
    );
    expect(texts('*')).toContain('days');
    expect(byTestId('e').style.flexGrow).not.toBe('1');
    expect(byTestId('e').style.minWidth).toBe('32px');
    expect(byTestId('p').style.flexGrow).toBe('1');
  });
});

describe('QuickAdd', () => {
  const setup = async () => {
    const onAdd = vi.fn();
    await render(<QuickAdd label="Add a Task" onAdd={onAdd} testID="q" />);
    const input = byTestId('q') as HTMLInputElement;
    act(() => input.focus());
    return { onAdd, input };
  };
  const enter = () => press('Enter');

  it('adds the trimmed text on Enter, then clears the field and keeps focus', async () => {
    const { onAdd, input } = await setup();
    await typeInto(input, '  Buy milk ');
    await enter();
    expect(onAdd).toHaveBeenCalledExactlyOnceWith('Buy milk');
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('adds on the Add button, keeping focus in the field', async () => {
    const { onAdd, input } = await setup();
    await typeInto(input, 'Buy milk');
    await click(byTestId('q-add'));
    expect(onAdd).toHaveBeenCalledExactlyOnceWith('Buy milk');
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('does nothing for blank text', async () => {
    const { onAdd, input } = await setup();
    await enter();
    await typeInto(input, '   ');
    await enter();
    await click(byTestId('q-add'));
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('disabled, adds nothing and keeps the typed text for when it opens', async () => {
    const onAdd = vi.fn();
    await render(
      <QuickAdd label="Add a Task" onAdd={onAdd} testID="q" disabled />,
    );
    const input = byTestId('q') as HTMLInputElement;
    act(() => input.focus());
    await typeInto(input, 'Buy milk');
    await press('Enter');
    await click(byTestId('q-add'));
    expect(onAdd).not.toHaveBeenCalled();
    expect(input.value).toBe('Buy milk');
    expect(byTestId('q-add').getAttribute('aria-disabled')).toBe('true');
  });
});
