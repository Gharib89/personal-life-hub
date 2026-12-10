// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '../../../../test-support/render';
import { ToastProvider } from '../../ui';
import { SignInScreen, SignUpScreen } from '../AuthScreens';

vi.mock('expo-router', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
}));
const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth }),
}));

let screen: Awaited<ReturnType<typeof render>> | undefined;
beforeEach(() => {
  auth.signInWithPassword.mockReset();
  auth.signUp.mockReset();
});
afterEach(async () => {
  await screen?.unmount();
  screen = undefined;
});

async function open(form: ReactNode): Promise<HTMLElement> {
  screen = await render(<ToastProvider>{form}</ToastProvider>);
  return screen.container;
}

const input = (root: HTMLElement, label: string) =>
  root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;

async function type(field: HTMLInputElement, text: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const submitButton = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-testid="auth-submit"]')!;

async function submit(root: HTMLElement) {
  await act(async () => submitButton(root).click());
}

async function fill(root: HTMLElement) {
  await type(input(root, 'Email'), 'laila@example.com');
  await type(input(root, 'Password'), 'nile-sunset-48');
}

describe('the sign-in and sign-up forms', () => {
  it('sign-up offers "Create account" as its title and its button, and neither form offers a guest path', async () => {
    const up = await open(<SignUpScreen />);
    expect(submitButton(up).textContent).toBe('Create account');
    expect(up.querySelector('[data-testid="auth-title"]')?.textContent).toBe(
      'Create account',
    );
    expect(up.textContent).not.toMatch(/guest/i);
    await screen?.unmount();
    const signIn = await open(<SignInScreen />);
    expect(submitButton(signIn).textContent).toBe('Sign in');
    expect(signIn.textContent).not.toMatch(/guest/i);
  });

  it('an empty Email or Password shows a field error under it and sends nothing', async () => {
    const root = await open(<SignInScreen />);
    await submit(root);
    expect(root.textContent).toContain('Enter your email');
    expect(root.textContent).toContain('Enter your password');
    expect(input(root, 'Email').getAttribute('aria-invalid')).toBe('true');
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('a wrong email or password shows a Toast saying so', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: {
        message: 'Invalid login credentials',
        code: 'invalid_credentials',
      },
    });
    const root = await open(<SignInScreen />);
    await fill(root);
    await submit(root);
    await vi.waitFor(() =>
      expect(root.textContent).toContain(
        "Couldn't sign in: the email or the password is wrong. Check both and try again.",
      ),
    );
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'laila@example.com',
      password: 'nile-sunset-48',
    });
  });

  it('while signing in the link to the other form is locked and dimmed', async () => {
    auth.signInWithPassword.mockReturnValue(new Promise(() => {}));
    const root = await open(<SignInScreen />);
    const link = () =>
      root.querySelector<HTMLElement>('[data-testid="auth-switch"]')!;
    expect(link().style.opacity).toBe('1');
    await fill(root);
    await submit(root);
    expect(link().getAttribute('aria-disabled')).toBe('true');
    expect(Number(link().style.opacity)).toBeLessThan(1);
  });

  it('while signing in the button is busy, reads "Signing in…" and the fields are locked', async () => {
    auth.signInWithPassword.mockReturnValue(new Promise(() => {}));
    const root = await open(<SignInScreen />);
    await fill(root);
    await submit(root);
    expect(submitButton(root).getAttribute('aria-busy')).toBe('true');
    expect(submitButton(root).textContent).toBe('Signing in…');
    expect(input(root, 'Email').disabled || input(root, 'Email').readOnly).toBe(
      true,
    );
  });
});
