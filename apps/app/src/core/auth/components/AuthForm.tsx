import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { useI18n } from '../../i18n';
import {
  Button,
  Card,
  Field,
  Screen,
  Text,
  Wordmark,
  message,
  useFocusRing,
  useTheme,
  useToast,
} from '../../ui';
import { useSessionState } from '../index';
import { supabase } from '../lib/supabase';

/**
 * The sign-in and sign-up form, in a card on the page (the Shell page's sign-in artboards). An empty field shows
 * its own error and sends nothing; a rejected request shows a Toast.
 */
export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const { t } = useI18n();
  const { space, control, opacity } = useTheme();
  const { handlers, ring } = useFocusRing();
  const toast = useToast();
  const { startOnboarding } = useSessionState();
  const signUp = mode === 'sign-up';
  const emailError =
    missing && !email.trim() ? t('auth.emailRequired') : undefined;
  const passwordError =
    missing && !password ? t('auth.passwordRequired') : undefined;

  async function submit() {
    if (!email.trim() || !password) {
      setMissing(true);
      return;
    }
    setBusy(true);
    const credentials = { email: email.trim(), password };
    const failed = (reason: string) =>
      toast.show({
        message: t(signUp ? 'auth.signUpFailed' : 'auth.signInFailed', {
          reason,
        }),
        length: 'long',
      });
    try {
      const { data, error: failure } = signUp
        ? await supabase.auth.signUp(credentials)
        : await supabase.auth.signInWithPassword(credentials);
      if (failure)
        failed(
          failure.code === 'invalid_credentials'
            ? t('auth.wrongCredentials')
            : failure.message,
        );
      // A new account starts with onboarding, which the signed-in screens open.
      else if (signUp && data.user) startOnboarding(data.user.id);
    } catch (err) {
      failed(message(err));
    } finally {
      // A thrown call must not leave the form disabled.
      setBusy(false);
    }
  }

  return (
    <Screen width="form" centered>
      <Card>
        <Wordmark name={t('shell.brand')} />
        <Text variant="title" testID="auth-title">
          {t(signUp ? 'auth.signUpTitle' : 'auth.signInTitle')}
        </Text>
        <Text tone="textMuted">
          {t(signUp ? 'auth.signUpLead' : 'auth.signInLead')}
        </Text>
        <Field
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          editable={!busy}
          error={emailError}
        />
        <Field
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          editable={!busy}
          error={passwordError}
        />
        <Button
          testID="auth-submit"
          block
          title={
            busy
              ? t(signUp ? 'auth.signingUp' : 'auth.signingIn')
              : t(signUp ? 'auth.signUp' : 'auth.signIn')
          }
          onPress={submit}
          busy={busy}
        />
        {/* A ghost link at the start, its whole 44 px row tappable, with a ghost Button's focus ring, pressed and
            hover opacity; locked and dimmed while the form is busy. A link, not a Button, because it navigates. */}
        <Link href={signUp ? '/sign-in' : '/sign-up'} asChild>
          <Pressable
            testID="auth-switch"
            disabled={busy}
            aria-disabled={busy || undefined}
            {...handlers}
            // A plain style object: Link asChild drops a style given as a function, so the pressed and hover
            // opacity sit on the label, set by the children function.
            style={{
              alignSelf: 'flex-start',
              justifyContent: 'center',
              minHeight: control.height,
              paddingVertical: space.xs,
              ...ring,
              opacity: busy ? opacity.disabled : 1,
            }}
          >
            {(state) => {
              const { pressed, hovered } = state as typeof state & {
                hovered?: boolean;
              };
              return (
                <Text
                  weight="medium"
                  tone="accent"
                  style={{
                    opacity: pressed
                      ? opacity.pressed
                      : hovered
                        ? opacity.hovered
                        : 1,
                  }}
                >
                  {t(signUp ? 'auth.toSignIn' : 'auth.toSignUp')}
                </Text>
              );
            }}
          </Pressable>
        </Link>
      </Card>
    </Screen>
  );
}
