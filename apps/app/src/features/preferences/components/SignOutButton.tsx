import { useState } from 'react';
import { signOut } from '../../../core/auth';
import { useI18n } from '../../../core/i18n';
import { Banner, Button, message } from '../../../core/ui';

export function SignOutButton() {
  // An offline sign-out fails and keeps the session; say so rather than doing nothing.
  const [error, setError] = useState<string | null>(null);
  const { t } = useI18n();
  return (
    <>
      <Button
        testID="sign-out"
        align="start"
        kind="secondary"
        title={t('preferences.signOut')}
        onPress={() => {
          setError(null);
          signOut().catch((err: unknown) => setError(message(err)));
        }}
      />
      {error ? (
        <Banner testID="sign-out-error" tone="error">
          {t('preferences.signOutFailed', { reason: error })}
        </Banner>
      ) : null}
    </>
  );
}
