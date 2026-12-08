import { describe, expect, it } from 'vitest';
import { supabaseStorage } from '../src/storage/adapters/supabase-storage.ts';

type Sent = { url: string; init: RequestInit };

function storeAnswering(res: () => Response) {
  const sent: Sent[] = [];
  const store = supabaseStorage({
    supabaseUrl: 'http://supabase.test',
    secretKey: 'sb_secret_test',
    fetcher: async (url, init) => {
      sent.push({ url: String(url), init: init ?? {} });
      return res();
    },
  });
  return { store, sent };
}

describe('the Supabase Storage adapter', () => {
  it('upserts the raw bytes into the private attachments bucket with the secret key', async () => {
    const { store, sent } = storeAnswering(() => new Response('{}'));
    const bytes = new Uint8Array([1, 2, 3]);
    await store.put('u/a', bytes, 'image/png');
    expect(sent[0]!.url).toBe(
      'http://supabase.test/storage/v1/object/attachments/u/a',
    );
    expect(sent[0]!.init).toMatchObject({
      method: 'POST',
      body: bytes,
      headers: {
        apikey: 'sb_secret_test',
        authorization: 'Bearer sb_secret_test',
        'content-type': 'image/png',
        'x-upsert': 'true',
      },
    });
  });

  it('turns the signed path Storage answers into a full link', async () => {
    const { store, sent } = storeAnswering(() =>
      Response.json({ signedURL: '/object/sign/attachments/u/a?token=t' }),
    );
    expect(await store.signedUrl('u/a', 3600)).toBe(
      'http://supabase.test/storage/v1/object/sign/attachments/u/a?token=t',
    );
    expect(sent[0]!.url).toBe(
      'http://supabase.test/storage/v1/object/sign/attachments/u/a',
    );
    expect(sent[0]!.init.body).toBe(JSON.stringify({ expiresIn: 3600 }));
  });

  it('throws on a refused request, so no row is written for it', async () => {
    const { store } = storeAnswering(
      () => new Response('Bucket not found', { status: 404 }),
    );
    await expect(
      store.put('u/a', new Uint8Array([1]), 'image/png'),
    ).rejects.toThrow(/storing u\/a failed: 404 Bucket not found/);
    await expect(store.signedUrl('u/a', 60)).rejects.toThrow(
      /signing u\/a failed/,
    );
  });
});
