import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Field, message, styles } from '../../ui';
import { supabase } from '../lib/supabase';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signUp = mode === 'sign-up';

  async function submit() {
    setBusy(true);
    setError(null);
    const credentials = { email: email.trim(), password };
    try {
      const { error: failure } = signUp
        ? await supabase.auth.signUp(credentials)
        : await supabase.auth.signInWithPassword(credentials);
      if (failure) setError(failure.message);
    } catch (err) {
      setError(message(err));
    } finally {
      // A thrown call must not leave the form disabled.
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title} testID="auth-title">
        {signUp ? 'Create account' : 'Sign in'}
      </Text>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        testID="auth-submit"
        title={signUp ? 'Sign up' : 'Sign in'}
        onPress={submit}
        disabled={busy}
      />
      <Link href={signUp ? '/sign-in' : '/sign-up'} style={styles.muted}>
        {signUp ? 'Have an account? Sign in' : 'New here? Create an account'}
      </Link>
    </View>
  );
}
