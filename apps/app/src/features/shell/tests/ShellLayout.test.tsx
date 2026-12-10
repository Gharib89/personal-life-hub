// @vitest-environment happy-dom
import { act } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import ShellLayout from '../ShellLayout';
import { render } from '../../../../test-support/render';
import { setViewportWidth } from '../../../../test-support/viewport';

const router = vi.hoisted(() => ({ navigate: vi.fn(), push: vi.fn() }));
const route = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('expo-router', async () => {
  const { Text } = await import('react-native');
  return {
    useRouter: () => router,
    usePathname: () => route.pathname,
    Redirect: ({ href }: { href: string }) => (
      <Text testID="redirect">{href}</Text>
    ),
  };
});
const session = vi.hoisted(() => ({ onboarding: false }));
vi.mock('../../../core/auth', () => ({ useSessionState: () => session }));
// The navigator is the framework's; the layout's own part is what surrounds it and the insets it hands down.
vi.mock('expo-router/js-tabs', async () => {
  const { Text } = await import('react-native');
  const { useSafeAreaInsets } = await import('react-native-safe-area-context');
  // Like the real navigator, it shows only the screens the layout declares.
  const Tabs = ({ children }: { children?: React.ReactNode }) => {
    const insets = useSafeAreaInsets();
    return (
      <>
        <Text testID="screen-insets">{`${insets.top},${insets.bottom}`}</Text>
        {children}
      </>
    );
  };
  Tabs.Screen = ({ name }: { name: string }) => (
    <Text testID={`route-${name}`}>{name}</Text>
  );
  return { Tabs };
});

let db: ReturnType<typeof useDatabase>;
let screen: Awaited<ReturnType<typeof render>>;

function Probe() {
  db = useDatabase();
  return null;
}

const KEYS = ['calendar', 'tasks', 'notes', 'weather', 'prayer_times'];
const byTestId = (id: string) =>
  screen.container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const press = (id: string) =>
  act(async () => {
    byTestId(id)?.click();
  });
const setEnabled = (module: string, on: number) =>
  act(async () => {
    await db.execute('UPDATE modules SET enabled = ? WHERE module = ?', [
      on,
      module,
    ]);
  });
const SAFE = { top: 47, bottom: 34, left: 0, right: 0 };

beforeEach(async () => {
  route.pathname = '/';
  screen = await render(
    <SafeAreaInsetsContext.Provider value={SAFE}>
      <SyncProvider>
        <I18nProvider>
          <Probe />
          <ShellLayout />
        </I18nProvider>
      </SyncProvider>
    </SafeAreaInsetsContext.Provider>,
  );
  await db.execute('DELETE FROM modules');
  for (const key of KEYS)
    await db.execute(
      "INSERT INTO modules (id, module, enabled, settings, version) VALUES (?, ?, 1, '{}', 1)",
      [`m-${key}`, key],
    );
});

afterEach(async () => {
  vi.clearAllMocks();
  await setViewportWidth(0);
  await screen.unmount();
});

const tabs = () =>
  [...screen.container.querySelectorAll('[data-testid^="tab-"]')]
    .map((el) => el.getAttribute('data-testid'))
    .filter((id) => id !== 'tab-bar');
const links = () =>
  [...screen.container.querySelectorAll('[data-testid^="nav-"]')].map((el) =>
    el.getAttribute('data-testid'),
  );

it('declares a screen for each route of the shell, as the navigator renders no undeclared route', async () => {
  const routes = [
    ...screen.container.querySelectorAll('[data-testid^="route-"]'),
  ].map((el) => el.getAttribute('data-testid'));
  expect(routes).toEqual([
    'route-index',
    'route-calendar',
    'route-tasks',
    'route-notes',
    'route-prayer',
  ]);
});

it('opens onboarding instead of Home for an account just created', async () => {
  expect(byTestId('redirect')).toBeNull();
  session.onboarding = true;
  await screen.unmount();
  screen = await render(
    <SyncProvider>
      <I18nProvider>
        <ShellLayout />
      </I18nProvider>
    </SyncProvider>,
  );
  session.onboarding = false;
  expect(byTestId('redirect')?.textContent).toBe('/onboarding');
  expect(byTestId('top-bar')).toBeNull();
});

describe('ShellLayout below 768 px', () => {
  beforeEach(() => setViewportWidth(390));

  it('shows the bottom tab bar with Home, Calendar, Tasks and Notes, and no top-bar links', async () => {
    await vi.waitFor(() =>
      expect(tabs()).toEqual([
        'tab-home',
        'tab-calendar',
        'tab-tasks',
        'tab-notes',
      ]),
    );
    expect(links()).toEqual([]);
    expect(byTestId('top-bar')).not.toBeNull();
    expect(byTestId('search')).not.toBeNull();
    expect(byTestId('search-field')).toBeNull();
  });

  it('drops the tab of a disabled Module and brings it back when it is enabled again', async () => {
    await vi.waitFor(() => expect(tabs()).toContain('tab-calendar'));
    await setEnabled('calendar', 0);
    await vi.waitFor(() => expect(tabs()).not.toContain('tab-calendar'));
    expect(tabs()).toEqual(['tab-home', 'tab-tasks', 'tab-notes']);
    await setEnabled('calendar', 1);
    await vi.waitFor(() => expect(tabs()).toContain('tab-calendar'));
  });

  it('marks the tab of the current route and navigates on a press', async () => {
    await vi.waitFor(() => expect(byTestId('tab-notes')).not.toBeNull());
    route.pathname = '/tasks';
    // The mocked path does not re-render the layout; a Module change does.
    await setEnabled('weather', 0);
    await vi.waitFor(() =>
      expect(byTestId('tab-tasks')?.getAttribute('aria-selected')).toBe('true'),
    );
    expect(byTestId('tab-home')?.getAttribute('aria-selected')).toBe('false');
    await press('tab-notes');
    expect(router.navigate).toHaveBeenCalledWith('/notes');
    await press('tab-home');
    expect(router.navigate).toHaveBeenCalledWith('/');
  });

  it('pads the bar for the bottom inset and the top bar for the top one, and gives the screens neither', async () => {
    expect(byTestId('tab-bar')?.style.paddingBottom).toBe('34px');
    expect(byTestId('top-bar')?.style.paddingTop).toBe('57px');
    expect(byTestId('screen-insets')?.textContent).toBe('0,0');
  });
});

describe('ShellLayout from 768 px', () => {
  beforeEach(() => setViewportWidth(1280));

  it('shows the destinations as top-bar links and the search field, and no tab bar', async () => {
    await vi.waitFor(() =>
      expect(links()).toEqual([
        'nav-home',
        'nav-calendar',
        'nav-tasks',
        'nav-notes',
      ]),
    );
    expect(byTestId('tab-bar')).toBeNull();
    expect(byTestId('search-field')?.textContent).toBe(
      'Search Events, Tasks and Notes',
    );
    expect(byTestId('search')).toBeNull();
  });

  it('drops the link of a disabled Module and brings it back when it is enabled again', async () => {
    await vi.waitFor(() => expect(links()).toContain('nav-calendar'));
    await setEnabled('calendar', 0);
    await vi.waitFor(() => expect(links()).not.toContain('nav-calendar'));
    await setEnabled('calendar', 1);
    await vi.waitFor(() => expect(links()).toContain('nav-calendar'));
  });

  it('marks the link of the current route and navigates on a press', async () => {
    await vi.waitFor(() => expect(byTestId('nav-tasks')).not.toBeNull());
    route.pathname = '/calendar';
    // The mocked path does not re-render the layout; a Module change does.
    await setEnabled('weather', 0);
    await vi.waitFor(() =>
      expect(byTestId('nav-calendar')?.getAttribute('aria-current')).toBe(
        'page',
      ),
    );
    await press('nav-tasks');
    expect(router.navigate).toHaveBeenCalledWith('/tasks');
  });

  it('keeps the bottom inset for the screens, as no tab bar covers it', async () => {
    expect(byTestId('screen-insets')?.textContent).toBe('0,34');
  });

  it('pushes Preferences over the shell from the settings button, which is named for the screen it opens', async () => {
    expect(byTestId('open-preferences')?.getAttribute('aria-label')).toBe(
      'Preferences',
    );
    await press('open-preferences');
    expect(router.push).toHaveBeenCalledWith('/preferences');
  });

  it('shows the wordmark', () => {
    expect(byTestId('top-bar')?.textContent).toContain('Morrow');
  });
});
