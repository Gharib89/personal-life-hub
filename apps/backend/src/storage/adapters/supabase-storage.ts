import type { AttachmentStore } from '../store.ts';

// The private bucket the notes migration creates.
const BUCKET = 'attachments';

/**
 * The Attachment store on Supabase Storage's REST API, called with the project's secret key,
 * which bypasses Storage's row-level security: the backend checks ownership itself.
 */
export function supabaseStorage(opts: {
  supabaseUrl: string;
  secretKey: string;
  fetcher?: typeof fetch;
}): AttachmentStore {
  const base = `${opts.supabaseUrl}/storage/v1`;
  const headers = {
    apikey: opts.secretKey,
    authorization: `Bearer ${opts.secretKey}`,
  };
  const call = opts.fetcher ?? fetch;
  const fail = async (what: string, res: Response) =>
    new Error(`${what} failed: ${res.status} ${await res.text()}`);

  return {
    async put(path, bytes, contentType) {
      const res = await call(`${base}/object/${BUCKET}/${path}`, {
        method: 'POST',
        headers: {
          ...headers,
          'content-type': contentType,
          'x-upsert': 'true',
        },
        body: bytes,
      });
      if (!res.ok) throw await fail(`storing ${path}`, res);
    },
    async signedUrl(path, expiresIn) {
      const res = await call(`${base}/object/sign/${BUCKET}/${path}`, {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ expiresIn }),
      });
      if (!res.ok) throw await fail(`signing ${path}`, res);
      // Storage answers a path relative to /storage/v1.
      const { signedURL } = (await res.json()) as { signedURL: string };
      return `${base}${signedURL}`;
    },
  };
}
