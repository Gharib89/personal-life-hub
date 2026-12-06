import { useState } from 'react';
import { signOut } from '../../../core/auth';
import { Banner, Button, message } from '../../../core/ui';

export function SignOutButton() {
  // An offline sign-out fails and keeps the session; say so rather than doing nothing.
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        testID="sign-out"
        kind="secondary"
        title="Sign out"
        onPress={() => {
          setError(null);
          signOut().catch((err: unknown) => setError(message(err)));
        }}
      />
      {error ? (
        <Banner testID="sign-out-error" tone="error">
          {error}
        </Banner>
      ) : null}
    </>
  );
}
