// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '../../../../test-support/render';
import { SignInScreen, SignUpScreen } from '../AuthScreens';
import { SessionProvider } from '../SessionProvider';
import { useSessionState } from '../index';

vi.mock('expo-router', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
}));
// Supabase Auth answers every sign-up and sign-in; no session event arrives, so nothing connects.
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
      signUp: async () => ({ error: null }),
      signInWithPassword: async () => ({ error: null }),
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

async function submit(auth: ReactNode) {
  screen = await render(
    <SessionProvider>
      <Probe />
      {auth}
    </SessionProvider>,
  );
  await act(async () => {
    screen!.container
      .querySelector<HTMLElement>('[data-testid="auth-submit"]')
      ?.click();
  });
}

describe('onboarding', () => {
  it('starts when an account is created', async () => {
    await submit(<SignUpScreen />);
    await vi.waitFor(() => expect(onboarding).toBe(true));
  });

  it('does not start on signing in to an existing account', async () => {
    await submit(<SignInScreen />);
    expect(onboarding).toBe(false);
  });
});
