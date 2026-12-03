import { AuthForm } from './components/AuthForm';

export function SignInScreen() {
  return <AuthForm mode="sign-in" />;
}

export function SignUpScreen() {
  return <AuthForm mode="sign-up" />;
}
