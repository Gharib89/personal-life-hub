// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n/I18nProvider';
import { useDatabase } from '../../sync';
import { SyncProvider } from '../../sync/SyncProvider';
import { SignInScreen, SignUpScreen } from '../AuthScreens';

// A Link needs a navigator around it; the screens' own text is what is under test.
vi.mock('expo-router', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let db: ReturnType<typeof useDatabase>;
function Probe() {
  db = useDatabase();
  return null;
}

let unmount: () => Promise<void>;
afterEach(() => unmount());

// Arabic, as the Preference sets it; a signed-out device would take its own language instead.
async function renderInArabic(screen: ReactNode): Promise<HTMLElement> {
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () =>
    root.render(
      <SyncProvider>
        <I18nProvider>
          <Probe />
          {screen}
        </I18nProvider>
      </SyncProvider>,
    ),
  );
  unmount = () => act(async () => root.unmount());
  await act(async () => {
    await db.execute('DELETE FROM preferences');
    await db.execute(
      "INSERT INTO preferences (id, language, version) VALUES ('p1', 'ar', 1)",
    );
  });
  return container;
}

describe('the sign-in and sign-up screens', () => {
  it.each([
    ['sign-in', <SignInScreen key="in" />, 'تسجيل الدخول'],
    ['sign-up', <SignUpScreen key="up" />, 'إنشاء حساب'],
  ])('show every %s string in Arabic', async (_name, screen, title) => {
    const container = await renderInArabic(screen);
    const text = () =>
      container.querySelector('[data-testid="auth-title"]')?.textContent;
    await vi.waitFor(() => expect(text()).toBe(title));
    expect(container.textContent).not.toMatch(/[A-Za-z]/);
    expect(
      container.querySelector('input[aria-label="البريد الإلكتروني"]'),
    ).not.toBeNull();
  });
});
