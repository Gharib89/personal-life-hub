// @vitest-environment happy-dom
import { act } from 'react';
import { Alert, I18nManager, Platform } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDatabase } from '../../sync';
import { SyncProvider } from '../../sync/SyncProvider';
import { I18nProvider } from '../I18nProvider';
import { translations, useI18n, useLanguageSwitch } from '../index';
import { render, renderHook } from '../../../../test-support/render';

const reloadAppAsync = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('expo', () => ({ reloadAppAsync }));

let db: ReturnType<typeof useDatabase>;
function Probe() {
  db = useDatabase();
  const { t, format } = useI18n();
  return (
    <>
      <span data-testid="title">{t('preferences.title')}</span>
      <span data-testid="version">
        {t('preferences.version', { n: format.number(12) })}
      </span>
    </>
  );
}

function DatabaseProbe() {
  db = useDatabase();
  return null;
}

describe('translations', () => {
  it('has an Arabic entry for every English one, and the reverse', () => {
    expect(Object.keys(translations.ar).sort()).toEqual(
      Object.keys(translations.en).sort(),
    );
  });

  it('writes every Arabic entry in Arabic, but the name of English itself', () => {
    const latinOnly = Object.entries(translations.ar).filter(
      ([, text]) => !/[؀-ۿ]/.test(text),
    );
    // Beside English's own name, only these entries are placeholders and symbols alone, with no words to
    // translate; each is named, so an untranslated entry still fails.
    expect(latinOnly).toEqual([
      ['preferences.regionSummary', '{language} · {place} · {hijri}'],
      ['preferences.unitsSummary', '{unit} · {currency}'],
      ['preferences.aboutSummary', '{version} · {sync}'],
      ['rates.pair', '{one} {code}'],
      ['rates.value', '{value} {base}'],
      ['rates.currencyOption', '{name} ({code})'],
      ['rates.resultOf', '{amount} {code} ='],
      ['prayer.timeLabel', '{prayer} {time}'],
      ['language.en', 'English'],
    ]);
  });
});

describe('I18nProvider', () => {
  // Unset until a render succeeds.
  let screen!: Awaited<ReturnType<typeof render>>;
  const byTestId = (id: string) =>
    screen.container.querySelector<HTMLElement>(`[data-testid="${id}"]`);

  beforeEach(async () => {
    screen = await render(
      <SyncProvider>
        <I18nProvider>
          <Probe />
        </I18nProvider>
      </SyncProvider>,
    );
    await db.execute('DELETE FROM preferences');
  });

  // Optional, so a failed render reports its own error rather than this one's.
  afterEach(() => screen?.unmount());

  it('follows the language Preference, mirroring the layout right to left for Arabic', async () => {
    await db.execute(
      "INSERT INTO preferences (id, language, time_zone, version) VALUES ('p1', 'ar', 'UTC', 1)",
    );
    await vi.waitFor(() =>
      expect(byTestId('title')?.textContent).toBe('التفضيلات'),
    );
    expect(byTestId('version')?.textContent).toBe('الإصدار ١٢');
    const root = screen.container.querySelector('[dir]');
    expect(root?.getAttribute('dir')).toBe('rtl');
    expect(root?.getAttribute('lang')).toBe('ar');

    await db.execute("UPDATE preferences SET language = 'en'");
    await vi.waitFor(() =>
      expect(byTestId('title')?.textContent).toBe('Preferences'),
    );
    expect(byTestId('version')?.textContent).toBe('Version 12');
    expect(screen.container.querySelector('[dir]')?.getAttribute('dir')).toBe(
      'ltr',
    );
  });
});

describe('useLanguageSwitch', () => {
  const os = Platform.OS;
  afterEach(() => {
    Platform.OS = os;
    vi.restoreAllMocks();
    reloadAppAsync.mockClear();
  });

  // Empties the upload queue, as completed uploads would.
  async function drainUploads() {
    for (
      let tx = await db.getNextCrudTransaction();
      tx;
      tx = await db.getNextCrudTransaction()
    )
      await tx.complete();
  }

  // Starts from an empty queue, whatever earlier tests wrote.
  async function mount() {
    const hook = await renderHook(useLanguageSwitch, (children) => (
      <SyncProvider>
        <DatabaseProbe />
        {children}
      </SyncProvider>
    ));
    await drainUploads();
    return hook;
  }

  it('switches on the web at once, with no confirmation and no reload', async () => {
    const alert = vi.spyOn(Alert, 'alert');
    const hook = await mount();
    await act(async () => {
      expect(await hook.current().confirm()).toBe(true);
      await hook.current().apply('ar');
    });
    expect(alert).not.toHaveBeenCalled();
    expect(reloadAppAsync).not.toHaveBeenCalled();
    await hook.unmount();
  });

  it('on mobile, asks first, then sets the direction and reloads', async () => {
    Platform.OS = 'android';
    // Presses the dialog's last button, Reload.
    vi.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons) =>
      buttons?.at(-1)?.onPress?.(),
    );
    const forceRTL = vi.spyOn(I18nManager, 'forceRTL');
    const hook = await mount();
    await act(async () => {
      expect(await hook.current().confirm()).toBe(true);
      await hook.current().apply('ar');
    });
    expect(forceRTL).toHaveBeenCalledWith(true);
    expect(reloadAppAsync).toHaveBeenCalledOnce();
    await hook.unmount();
  });

  it('on mobile, reloads only once the upload queue is empty, so a reload never cuts an upload short', async () => {
    Platform.OS = 'android';
    const hook = await mount();
    await db.execute(
      "INSERT INTO preferences (id, language, version) VALUES ('p2', 'ar', 1)",
    );
    let applied = false;
    const apply = act(async () => {
      await hook.current().apply('ar');
      applied = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(applied).toBe(false);
    expect(reloadAppAsync).not.toHaveBeenCalled();

    await drainUploads();
    await apply;
    expect(reloadAppAsync).toHaveBeenCalledOnce();
    await db.execute("DELETE FROM preferences WHERE id = 'p2'");
    await drainUploads();
    await hook.unmount();
  });

  it('on mobile, still reloads when the upload queue cannot be read', async () => {
    Platform.OS = 'android';
    const hook = await mount();
    vi.spyOn(db, 'getUploadQueueStats').mockRejectedValue(new Error('closed'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await act(async () => {
      await hook.current().apply('ar');
    });
    expect(reloadAppAsync).toHaveBeenCalledOnce();
    await hook.unmount();
  });

  it('on mobile, a cancelled confirmation answers false', async () => {
    Platform.OS = 'android';
    vi.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons) =>
      buttons?.[0]?.onPress?.(),
    );
    const hook = await mount();
    await act(async () => {
      expect(await hook.current().confirm()).toBe(false);
    });
    await hook.unmount();
  });
});
