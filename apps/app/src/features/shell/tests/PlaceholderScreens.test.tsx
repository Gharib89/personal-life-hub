// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import { CalendarScreen } from '../PlaceholderScreens';
import { render } from '../../../../test-support/render';

let unmount: (() => Promise<void>) | undefined;

afterEach(async () => {
  await unmount?.();
});

describe('placeholder screens', () => {
  it.each([['Calendar', CalendarScreen]])(
    "the %s screen shows its title with a Coming soon badge, today's date and its own empty state, and no Add",
    async (title, Screen) => {
      const view = await render(
        <SyncProvider>
          <I18nProvider>
            <Screen />
          </I18nProvider>
        </SyncProvider>,
      );
      unmount = view.unmount;
      const text = view.container.textContent;
      expect(text).toContain(title);
      expect(text).toContain('Coming soon');
      expect(
        view.container.querySelector('[data-testid="date"]')?.textContent,
      ).toMatch(/\d/);
      expect(text).toContain('Calendar is on its way');
      expect(text).toContain(
        'Your Events will show here. Until then, Home shows what is next today.',
      );
      expect(view.container.querySelector('[data-testid="add"]')).toBeNull();
    },
  );
});
