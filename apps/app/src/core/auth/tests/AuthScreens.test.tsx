// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '../../../../test-support/render';
import { I18nProvider } from '../../i18n/I18nProvider';
import { useDatabase } from '../../sync';
import { SyncProvider } from '../../sync/SyncProvider';
import { ToastProvider } from '../../ui';
import { SignInScreen, SignUpScreen } from '../AuthScreens';

// A Link needs a navigator around it; the screens' own text is what is under test.
vi.mock('expo-router', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
}));

let db: ReturnType<typeof useDatabase>;
function Probe() {
  db = useDatabase();
  return null;
}

let screen: Awaited<ReturnType<typeof render>> | undefined;
afterEach(() => screen?.unmount());

// Arabic, as the Preference sets it; a signed-out device would take its own language instead.
async function renderInArabic(auth: ReactNode): Promise<HTMLElement> {
  screen = await render(
    <SyncProvider>
      <I18nProvider>
        <Probe />
        <ToastProvider>{auth}</ToastProvider>
      </I18nProvider>
    </SyncProvider>,
  );
  await act(async () => {
    await db.execute('DELETE FROM preferences');
    await db.execute(
      "INSERT INTO preferences (id, language, version) VALUES ('p1', 'ar', 1)",
    );
  });
  return screen.container;
}

describe('the sign-in and sign-up screens', () => {
  it.each([
    ['sign-in', <SignInScreen key="in" />, 'تسجيل الدخول'],
    ['sign-up', <SignUpScreen key="up" />, 'إنشاء حساب'],
  ])('show every %s string in Arabic', async (_name, auth, title) => {
    const container = await renderInArabic(auth);
    const text = () =>
      container.querySelector('[data-testid="auth-title"]')?.textContent;
    await vi.waitFor(() => expect(text()).toBe(title));
    expect(container.textContent).not.toMatch(/[A-Za-z]/);
    expect(
      container.querySelector('input[aria-label="البريد الإلكتروني"]'),
    ).not.toBeNull();
    // The Wordmark heads the form, named in the screen's language.
    expect(
      container
        .querySelector('[data-testid="wordmark-mark"]')
        ?.closest('[role="img"]')
        ?.getAttribute('aria-label'),
    ).toBe('مورو');
  });
});
