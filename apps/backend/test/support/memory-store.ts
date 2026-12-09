import type { AttachmentStore } from '../../src/storage/store.ts';

/** The Attachment store port's fake: objects in memory, and a link that names the object. */
export class MemoryStore implements AttachmentStore {
  readonly objects = new Map<
    string,
    { bytes: Uint8Array; contentType: string }
  >();
  failPuts = false;
  // Runs while a put is in flight, for a test that races another upload against it.
  duringPut: (() => Promise<unknown>) | null = null;

  async put(path: string, bytes: Uint8Array, contentType: string) {
    if (this.failPuts) throw new Error('the store is down');
    await this.duringPut?.();
    this.objects.set(path, { bytes, contentType });
  }

  async signedUrl(path: string, expiresInSeconds: number) {
    if (!this.objects.has(path)) throw new Error(`no object at ${path}`);
    return `memory://${path}?expires=${expiresInSeconds}`;
  }
}
