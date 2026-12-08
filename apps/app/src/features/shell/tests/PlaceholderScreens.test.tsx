// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import {
  CalendarScreen,
  NotesScreen,
  TasksScreen,
} from '../PlaceholderScreens';
import { render } from '../../../../test-support/render';

let unmount: (() => Promise<void>) | undefined;

afterEach(async () => {
  await unmount?.();
});

describe('placeholder screens', () => {
  it.each([
    ['Calendar', CalendarScreen],
    ['Tasks', TasksScreen],
    ['Notes', NotesScreen],
  ])(
    'the %s screen shows its title over a "Nothing here yet" empty state, and no Add',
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
      expect(text).toContain('Nothing here yet');
      expect(text).toContain('This screen is on its way.');
      expect(view.container.querySelector('[data-testid="add"]')).toBeNull();
    },
  );
});
