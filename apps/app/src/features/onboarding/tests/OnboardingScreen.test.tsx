// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OnboardingScreen from '../OnboardingScreen';
import { render } from '../../../../test-support/render';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('expo-router', () => ({ useRouter: () => router }));
const session = vi.hoisted(() => ({ setOnboarding: vi.fn() }));
vi.mock('../../../core/auth', () => ({
  useSessionState: () => ({ onboarding: true, ...session }),
}));

let screen: Awaited<ReturnType<typeof render>>;
const press = (id: string) =>
  act(async () => {
    screen.container
      .querySelector<HTMLElement>(`[data-testid="${id}"]`)
      ?.click();
  });

beforeEach(async () => {
  screen = await render(<OnboardingScreen />);
});
afterEach(async () => {
  router.replace.mockClear();
  session.setOnboarding.mockClear();
  await screen.unmount();
});

describe('OnboardingScreen', () => {
  it('offers setting a location, which opens the Saved Locations screen and ends onboarding', async () => {
    expect(screen.container.textContent).toContain(
      'Weather and Prayer Times need a place',
    );
    await press('onboarding-set-location');
    expect(session.setOnboarding).toHaveBeenCalledWith(false);
    expect(router.replace).toHaveBeenCalledWith('/locations');
  });

  it('can be skipped, going Home with onboarding over', async () => {
    await press('onboarding-skip');
    expect(session.setOnboarding).toHaveBeenCalledWith(false);
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});
