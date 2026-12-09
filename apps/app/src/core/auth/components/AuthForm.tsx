import { Link } from 'expo-router';
import { useState } from 'react';
import { useI18n } from '../../i18n';
import {
  Banner,
  Button,
  Field,
  Screen,
  Text,
  Wordmark,
  message,
} from '../../ui';
import { useSessionState } from '../index';
import { supabase } from '../lib/supabase';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { t } = useI18n();
  const { startOnboarding } = useSessionState();
  const signUp = mode === 'sign-up';

  async function submit() {
    setBusy(true);
    setError(null);
    const credentials = { email: email.trim(), password };
    try {
      const { data, error: failure } = signUp
        ? await supabase.auth.signUp(credentials)
        : await supabase.auth.signInWithPassword(credentials);
      if (failure) setError(failure.message);
      // A new account starts with onboarding, which the signed-in screens open.
      else if (signUp && data.user) startOnboarding(data.user.id);
    } catch (err) {
      setError(message(err));
    } finally {
      // A thrown call must not leave the form disabled.
      setBusy(false);
    }
  }

  return (
    <Screen width="form" centered>
      <Wordmark name={t('shell.brand')} />
      <Text variant="title" testID="auth-title">
        {t(signUp ? 'auth.signUpTitle' : 'auth.signInTitle')}
      </Text>
      <Field
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />
      <Field
        label={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      {error ? (
        <Banner tone="error">
          {t(signUp ? 'auth.signUpFailed' : 'auth.signInFailed', {
            reason: error,
          })}
        </Banner>
      ) : null}
      <Button
        testID="auth-submit"
        align="start"
        title={t(signUp ? 'auth.signUp' : 'auth.signIn')}
        onPress={submit}
        disabled={busy}
      />
      <Link href={signUp ? '/sign-in' : '/sign-up'}>
        <Text tone="accent">
          {t(signUp ? 'auth.toSignIn' : 'auth.toSignUp')}
        </Text>
      </Link>
    </Screen>
  );
}
