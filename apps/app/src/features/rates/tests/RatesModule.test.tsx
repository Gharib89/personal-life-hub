// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { translations } from '../../../core/i18n';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import { RatesModule } from '..';
import { render } from '../../../../test-support/render';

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
        <RatesModule />
      </I18nProvider>
    </SyncProvider>,
  );
// The container first, then the document: a searchable picker opens its options in a sheet, whose Modal
// portals out of the detached container into the body.
const byTestId = (id: string) =>
  screen.container.querySelector<HTMLElement>(`[data-testid="${id}"]`) ??
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const press = (id: string) =>
  act(async () => {
    byTestId(id)?.click();
  });
async function typeInto(id: string, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  await act(async () => {
    const input = byTestId(id) as HTMLInputElement;
    setValue?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const eventually = (check: () => unknown) =>
  vi.waitFor(check, { timeout: 5_000 });
vi.setConfig({ testTimeout: 20_000 });
const text = () => screen.container.textContent ?? '';

const snapshot = (
  day: string,
  rates: Record<string, number>,
  retrieved: string,
  staleAfter: string,
) =>
  db.execute(
    'INSERT INTO rate_snapshots (id, day, base, rates, retrieved_at, stale_after) VALUES (?, ?, ?, ?, ?, ?)',
    [`r-${day}`, day, 'USD', JSON.stringify(rates), retrieved, staleAfter],
  );

const seedTwoDays = async () => {
  await snapshot(
    '2026-12-05',
    { USD: 1, EGP: 49, EUR: 0.9, GBP: 0.8 },
    '2026-12-05 08:00:00.000Z',
    '2026-12-06 10:00:00.000Z',
  );
  await snapshot(
    '2026-12-06',
    { USD: 1, EGP: 50, EUR: 0.8, GBP: 0.8 },
    '2026-12-06 08:00:00.000Z',
    '2026-12-07 10:00:00.000Z',
  );
};

// The converter is the tab the Module opens on.
const openWatchlist = async () => {
  await eventually(() =>
    expect(byTestId('rates-view-watchlist')).not.toBeNull(),
  );
  await press('rates-view-watchlist');
  await eventually(() => expect(byTestId('rate-USD')).not.toBeNull());
};

const watchlist = async () =>
  JSON.parse(
    (
      await db.get<{ settings: string }>(
        "SELECT settings FROM modules WHERE module = 'rates'",
      )
    ).settings,
  ).watchlist as string[];

beforeEach(async () => {
  // 09:00 UTC on Monday 7 December 2026, an hour before the newest snapshot goes stale.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T09:00:00Z'));
  screen = await mount();
  for (const table of ['rate_snapshots', 'modules', 'preferences'])
    await db.execute(`DELETE FROM ${table}`);
  await db.execute(
    "INSERT INTO preferences (id, time_zone, base_currency, language, version) VALUES ('p1', 'UTC', 'EGP', 'en', 1)",
  );
  await db.execute(
    'INSERT INTO modules (id, module, enabled, settings, version) VALUES (?, ?, 1, ?, 1)',
    ['m-rates', 'rates', JSON.stringify({ watchlist: ['USD', 'EUR'] })],
  );
  await eventually(() => expect(byTestId('rates-unavailable')).not.toBeNull());
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  await screen.unmount();
});

describe('RatesModule', () => {
  it('BR-14 shows an explicit unavailable state, never a blank Module, when no rate was ever retrieved', () => {
    expect(text()).toContain('Rates unavailable');
    expect(text()).toContain('They arrive with the daily fetch.');
    // Rates reach a device only by sync, so there is nothing to retry.
    expect(
      byTestId('rates-unavailable')?.querySelector('button, [role="button"]'),
    ).toBeNull();
  });

  it('waits for the first sync, rather than saying rates are unavailable, before the device has synced', async () => {
    await db.execute('DELETE FROM preferences');
    await eventually(() => expect(byTestId('rates-waiting')).not.toBeNull());
    expect(text()).toContain('Waiting for the first sync');
    expect(byTestId('rates-unavailable')).toBeNull();
  });

  it('shows each Watchlist pair in the base currency with the previous close and the retrieval time', async () => {
    await seedTwoDays();
    await openWatchlist();

    expect(byTestId('rate-USD')?.textContent).toContain('1 USD');
    expect(byTestId('rate-USD')?.textContent).toContain('50 EGP');
    expect(byTestId('rate-USD')?.textContent).toContain(
      'Previous close: 49 EGP',
    );
    expect(byTestId('rate-EUR')?.textContent).toContain('62.5 EGP');
    expect(byTestId('rates-retrieved')?.textContent).toBe(
      'Retrieved Sunday, December 6, 2026, 8:00 AM',
    );
    expect(byTestId('rates-stale')).toBeNull();
  });

  it('BR-13 marks the values stale once the newest snapshot passes its stale time, keeping them and their retrieval time', async () => {
    await seedTwoDays();
    // The Module reads the time when it mounts and once a minute after: open it again at the stale time.
    await screen.unmount();
    vi.setSystemTime(new Date('2026-12-07T10:00:00Z'));
    screen = await mount();
    await eventually(() => expect(byTestId('rates-stale')).not.toBeNull());
    await openWatchlist();

    expect(byTestId('rates-stale')?.textContent).toBe('Stale');
    expect(byTestId('rate-USD')?.textContent).toContain('50 EGP');
    expect(byTestId('rates-retrieved')?.textContent).toContain(
      'December 6, 2026',
    );
  });

  it('shows one view at a time, the converter first, with the retrieval time in each', async () => {
    await seedTwoDays();
    await eventually(() => expect(byTestId('rates-amount')).not.toBeNull());
    expect(
      [...screen.container.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent,
      ),
    ).toEqual(['Converter', 'Watchlist', 'History']);
    expect(byTestId('rate-USD')).toBeNull();
    expect(byTestId('rates-history-of')).toBeNull();

    await press('rates-view-watchlist');
    await eventually(() => expect(byTestId('rate-USD')).not.toBeNull());
    expect(byTestId('rates-amount')).toBeNull();
    expect(byTestId('rates-retrieved')).not.toBeNull();

    await press('rates-view-history');
    await eventually(() => expect(byTestId('rates-history-of')).not.toBeNull());
    expect(byTestId('rates-amount')).toBeNull();
    expect(byTestId('rates-retrieved')).not.toBeNull();
  });

  it('converts an amount of the chosen currency, into the base currency until another is picked, from the stored snapshot', async () => {
    await seedTwoDays();
    await eventually(() =>
      expect(byTestId('rates-view-convert')).not.toBeNull(),
    );
    await press('rates-view-convert');
    await eventually(() => expect(byTestId('rates-amount')).not.toBeNull());

    await typeInto('rates-amount', '100');
    await eventually(() =>
      expect(byTestId('rates-result')?.textContent).toBe('5,000'),
    );
    expect(byTestId('rates-result-of')?.textContent).toBe('100 USD =');
    expect(byTestId('rates-into')?.textContent).toBe('EGP');
    await press('rates-currency');
    await press('rates-currency-option-EUR');
    await eventually(() =>
      expect(byTestId('rates-result')?.textContent).toBe('6,250'),
    );
    expect(byTestId('rates-result-of')?.textContent).toBe('100 EUR =');

    await press('rates-into');
    await press('rates-into-option-GBP');
    await eventually(() =>
      expect(byTestId('rates-result')?.textContent).toBe('100'),
    );
    expect(byTestId('rates-into')?.textContent).toBe('GBP');
    // The base currency is a source too once the result is in another currency.
    await press('rates-currency');
    await press('rates-currency-option-EGP');
    await eventually(() =>
      expect(byTestId('rates-result')?.textContent).toBe('1.6'),
    );
    // An empty field converts nothing.
    await typeInto('rates-amount', '');
    await eventually(() => expect(byTestId('rates-result')).toBeNull());
  });

  it('shows a value below one with its significant digits, never as 0', async () => {
    await snapshot(
      '2026-12-06',
      { USD: 1, EGP: 50, IRR: 42000 },
      '2026-12-06 08:00:00.000Z',
      '2026-12-07 10:00:00.000Z',
    );
    await eventually(() => expect(byTestId('rates-amount')).not.toBeNull());
    await typeInto('rates-amount', '1');
    await press('rates-currency');
    await press('rates-currency-option-IRR');
    await press('rates-into');
    await press('rates-into-option-USD');
    await eventually(() =>
      expect(byTestId('rates-result')?.textContent).toBe('0.00002381'),
    );
  });

  it('finds a currency to pick by searching its code', async () => {
    await seedTwoDays();
    await eventually(() =>
      expect(byTestId('rates-view-convert')).not.toBeNull(),
    );
    await press('rates-view-convert');
    await eventually(() => expect(byTestId('rates-currency')).not.toBeNull());
    await press('rates-currency');
    expect(byTestId('rates-currency-option-EGP')).not.toBeNull();

    await typeInto('rates-currency-search', 'gb');
    await eventually(() =>
      expect(byTestId('rates-currency-option-EGP')).toBeNull(),
    );
    expect(byTestId('rates-currency-option-GBP')).not.toBeNull();
    expect(byTestId('rates-currency-option-USD')).toBeNull();
  });

  it('names each currency in the picker, as Preferences does, and finds it by name too', async () => {
    await seedTwoDays();
    await eventually(() => expect(byTestId('rates-currency')).not.toBeNull());
    // The field keeps the code, so it fits beside the amount; the list names each currency.
    // Until the preferences row loads, the base is USD and the field shows the first other currency.
    await eventually(() =>
      expect(byTestId('rates-currency')?.textContent).toBe('USD'),
    );
    await press('rates-currency');
    expect(byTestId('rates-currency-option-EGP')?.textContent).toBe(
      'Egyptian pound (EGP)',
    );

    await typeInto('rates-currency-search', 'pound');
    await eventually(() =>
      expect(byTestId('rates-currency-option-USD')).toBeNull(),
    );
    expect(byTestId('rates-currency-option-EGP')).not.toBeNull();
    expect(byTestId('rates-currency-option-GBP')).not.toBeNull();
  });

  it('lists the short history of a Watchlist currency from the stored days', async () => {
    await seedTwoDays();
    await eventually(() =>
      expect(byTestId('rates-view-history')).not.toBeNull(),
    );
    await press('rates-view-history');
    await eventually(() =>
      expect(byTestId('history-2026-12-05')).not.toBeNull(),
    );
    expect(byTestId('history-2026-12-06')?.textContent).toContain('50 EGP');
    expect(byTestId('history-2026-12-05')?.textContent).toContain('49 EGP');
  });

  it('lists the history of another stored currency when the Watchlist holds only the base, never a blank tab', async () => {
    await db.execute("UPDATE modules SET settings = ? WHERE module = 'rates'", [
      JSON.stringify({ watchlist: ['EGP'] }),
    ]);
    await seedTwoDays();
    await eventually(() =>
      expect(byTestId('rates-view-history')).not.toBeNull(),
    );
    await press('rates-view-history');
    await eventually(() =>
      expect(byTestId('history-2026-12-06')?.textContent).toContain('62.5 EGP'),
    );
  });

  it('adds a currency to the Watchlist and removes one, in the Module settings', async () => {
    await seedTwoDays();
    await openWatchlist();
    await eventually(() => expect(byTestId('rates-add')).not.toBeNull());

    await press('rates-add');
    await press('rates-add-option-GBP');
    await eventually(async () =>
      expect(await watchlist()).toEqual(['USD', 'EUR', 'GBP']),
    );
    await eventually(() => expect(byTestId('rate-GBP')).not.toBeNull());

    await press('remove-USD');
    await eventually(async () =>
      expect(await watchlist()).toEqual(['EUR', 'GBP']),
    );
  });

  it('shows the empty Watchlist state, with Add to Watchlist under it, once every currency is removed', async () => {
    await seedTwoDays();
    await openWatchlist();
    expect(byTestId('rates-watchlist-empty')).toBeNull();

    await press('remove-USD');
    await eventually(() => expect(byTestId('rate-USD')).toBeNull());
    await press('remove-EUR');
    await eventually(async () => expect(await watchlist()).toEqual([]));
    await eventually(() =>
      expect(byTestId('rates-watchlist-empty')).not.toBeNull(),
    );
    expect(text()).toContain('No currencies on your Watchlist');
    expect(text()).toContain('Add one to see its value in EGP.');
    expect(byTestId('rates-add')?.textContent).toBe('Choose a currency');
  });

  it('shows the label of every converter field, the result’s Into included', async () => {
    await seedTwoDays();
    await eventually(() => expect(byTestId('rates-into')).not.toBeNull());
    for (const label of ['Amount', 'Currency', 'Into'])
      expect(
        [...screen.container.querySelectorAll('div')].some(
          (d) => d.children.length === 0 && d.textContent === label,
        ),
      ).toBe(true);
  });
});

describe('the Rates strings', () => {
  // Data only: a value, a time, a name. Nothing that reads movement, predicts or advises.
  const ADVICE =
    /\b(buy|sell|hold|should|recommend|advice|advise|good|bad|best|worst|strong|weak|up|down|rise|rising|fall|falling|gain|loss|trend|expect|forecast|predict|likely|opportunity)\b/i;

  it('BR-16 no Rates string in English interprets, predicts or advises', () => {
    const rates = Object.entries(translations.en).filter(
      ([key]) => key.startsWith('rates.') || key === 'module.rates',
    );
    expect(rates.length).toBeGreaterThan(10);
    expect(rates.filter(([, value]) => ADVICE.test(value))).toEqual([]);
  });

  // Stems, matched anywhere in a word, as Arabic attaches prefixes and suffixes; `\b` sees no Arabic letters.
  const ADVICE_AR =
    /(ارتفاع|ارتفع|انخفاض|انخفض|صعود|هبوط|شراء|اشتر|بيع|توقع|تنبؤ|ينصح|نصيحة|أفضل|أسوأ|قوي|ضعيف|ربح|خسارة|اتجاه|فرصة|محتمل)/;

  it('BR-16 no Rates string in Arabic interprets, predicts or advises', () => {
    const rates = Object.entries(translations.ar).filter(
      ([key]) => key.startsWith('rates.') || key === 'module.rates',
    );
    expect(rates.length).toBeGreaterThan(10);
    // Diacritics dropped, so a vowelled word such as يُتوقع still matches its stem.
    const flagged = rates.filter(([, value]) =>
      ADVICE_AR.test(value.replace(/[ً-ْ]/g, '')),
    );
    expect(flagged).toEqual([]);
  });
});
