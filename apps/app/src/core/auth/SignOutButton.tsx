import { useState } from 'react';
import { Button, Muted } from '../ui';
import { signOut } from './index';
import { message } from './lib/supabase';

export function SignOutButton() {
  // An offline sign-out fails and keeps the session; say so rather than doing nothing.
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        testID="sign-out"
        title="Sign out"
        onPress={() => {
          setError(null);
          signOut().catch((err: unknown) => setError(message(err)));
        }}
      />
      {error ? <Muted testID="sign-out-error">{error}</Muted> : null}
    </>
  );
}
