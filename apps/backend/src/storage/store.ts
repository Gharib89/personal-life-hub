/**
 * The Attachment store port: private storage for Attachment images (ADR 0020). Paths are
 * `<user_id>/<attachment_id>`. The real adapter is Supabase Storage; tests use a fake.
 */
export type AttachmentStore = {
  /** Writes the object, replacing one already at the path, so a re-sent upload is safe. */
  put(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** A link that reads the object without a session until it expires. */
  signedUrl(path: string, expiresInSeconds: number): Promise<string>;
};
