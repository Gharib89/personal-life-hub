// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '../../../../test-support/render';
import { ToastProvider } from '../../ui';
import { SignInScreen, SignUpScreen } from '../AuthScreens';
import { SessionProvider } from '../SessionProvider';
import { useSessionState } from '../index';

vi.mock('expo-router', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
}));
// Supabase Auth answers every sign-up with the new account and every sign-in; a session arrives only when a
// test emits one, as Supabase would after the account is confirmed or signed in.
const auth = vi.hoisted(() => ({
  emit: (_event: string, _session: unknown) => {},
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      onAuthStateChange: (cb: typeof auth.emit) => {
        auth.emit = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signUp: async () => ({ data: { user: { id: 'new-user' } }, error: null }),
      signInWithPassword: async () => ({ data: { user: null }, error: null }),
    },
  }),
}));

let onboarding: boolean | undefined;
function Probe() {
  onboarding = useSessionState().onboarding;
  return null;
}

let screen: Awaited<ReturnType<typeof render>> | undefined;
afterEach(() => screen?.unmount());

async function submit(form: ReactNode) {
  screen = await render(
    <SessionProvider>
      <ToastProvider>
        <Probe />
        {form}
      </ToastProvider>
    </SessionProvider>,
  );
  // The form sends nothing while a field is empty.
  for (const [label, text] of [
    ['Email', 'laila@example.com'],
    ['Password', 'nile-sunset-48'],
  ]) {
    const field = screen.container.querySelector<HTMLInputElement>(
      `input[aria-label="${label}"]`,
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set?.call(field, text);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  await act(async () => {
    screen!.container
      .querySelector<HTMLElement>('[data-testid="auth-submit"]')
      ?.click();
  });
}

// INITIAL_SESSION adopts the User without clearing a local database, which these tests do not mount.
const signedIn = (userId: string) =>
  act(async () => auth.emit('INITIAL_SESSION', { user: { id: userId } }));

describe('onboarding', () => {
  it('starts when an account is created and it signs in', async () => {
    await submit(<SignUpScreen />);
    await signedIn('new-user');
    await vi.waitFor(() => expect(onboarding).toBe(true));
  });

  it('does not start on signing in to an existing account', async () => {
    await submit(<SignInScreen />);
    await signedIn('old-user');
    expect(onboarding).toBe(false);
  });

  it('is not offered to another account signed in after an unfinished sign-up', async () => {
    await submit(<SignUpScreen />);
    // The new account awaits confirmation; an existing account signs in instead.
    await signedIn('old-user');
    await vi.waitFor(() => expect(onboarding).toBe(false));
  });
});
