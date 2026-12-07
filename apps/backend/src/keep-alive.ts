import { ensureSignIn, type Fetcher } from './seed.ts';

// The daily keep-alive (spec #33, Deployment; docs/runbook.md): free Supabase projects pause,
// and free PowerSync Cloud instances deactivate, after about a week idle. Each run signs in
// as its own service User, makes an explicit Supabase call and runs one headless PowerSync
// sync to a complete checkpoint, so both services see a real client.

/** The keep-alive's own sign-in, never the persona, so a seed reset leaves it alone. */
export const KEEP_ALIVE_USER = {
  id: 'c41a0000-0000-4000-8000-00000000a11e',
  email: 'keep-alive@example.com',
} as const;

export type KeepAliveOptions = {
  supabaseUrl: string;
  publishableKey: string;
  secretKey: string;
  password: string;
  powersyncUrl: string;
  /** How long the sync may take to reach a complete checkpoint; one minute by default. */
  syncTimeoutMs?: number;
};

export async function keepAlive(
  opts: KeepAliveOptions,
  fetcher: Fetcher = fetch,
): Promise<{ lastOpId: string }> {
  await ensureSignIn(KEEP_ALIVE_USER, opts, fetcher);

  const signIn = await fetcher(
    `${opts.supabaseUrl}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: {
        apikey: opts.publishableKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        email: KEEP_ALIVE_USER.email,
        password: opts.password,
      }),
    },
  );
  if (!signIn.ok)
    throw new Error(
      `signing in failed: ${signIn.status} ${await signIn.text()}`,
    );
  const { access_token: token } = (await signIn.json()) as {
    access_token: string;
  };

  const call = await fetcher(
    `${opts.supabaseUrl}/rest/v1/preferences?select=id&limit=1`,
    {
      method: 'GET',
      headers: {
        apikey: opts.publishableKey,
        authorization: `Bearer ${token}`,
      },
    },
  );
  if (!call.ok)
    throw new Error(
      `the Supabase call failed: ${call.status} ${await call.text()}`,
    );
  await call.body?.cancel();

  const timeoutMs = opts.syncTimeoutMs ?? 60_000;
  try {
    return await syncOnce(opts.powersyncUrl, token, fetcher, timeoutMs);
  } catch (err) {
    if ((err as { name?: string }).name === 'TimeoutError')
      throw new Error(
        `the sync reached no complete checkpoint in ${timeoutMs} ms`,
        { cause: err },
      );
    throw err;
  }
}

// Opens the sync stream (newline-delimited JSON) and reads it until the first complete
// checkpoint; the stream stays open with keepalive lines after that, so it is cancelled.
async function syncOnce(
  powersyncUrl: string,
  token: string,
  fetcher: Fetcher,
  timeoutMs: number,
): Promise<{ lastOpId: string }> {
  const res = await fetcher(`${powersyncUrl}/sync/stream`, {
    method: 'POST',
    headers: {
      authorization: `Token ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ raw_data: true, include_checksum: true }),
    // A stalled sync fails the run red, rather than timing the job out as cancelled.
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok || !res.body)
    throw new Error(
      `opening the sync stream failed: ${res.status} ${await res.text()}`,
    );
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffered = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffered += value;
      const lines = buffered.split('\n');
      buffered = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const message = JSON.parse(line) as {
          checkpoint_complete?: { last_op_id: string };
        };
        if (message.checkpoint_complete)
          return { lastOpId: message.checkpoint_complete.last_op_id };
      }
    }
  } finally {
    await reader.cancel();
  }
  throw new Error('the sync stream ended before a complete checkpoint');
}
