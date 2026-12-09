import * as ImagePicker from 'expo-image-picker';
import { api } from '../../../core/auth';
import { newId, settleUploads, useDatabase } from '../../../core/sync';

// The Note may still be in the upload queue (the backend answers not_found) or the network may drop: try
// again after each wait, then give up.
const RETRY_WAITS_MS = [1000, 2000, 4000];

export type AddImageError = 'tooLarge' | 'notAnImage' | 'failed';
/** The new Attachment's id; an error to show; nothing when the User closed the picker. */
export type AddImageResult = { id: string } | { error: AddImageError } | null;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Picks an image from the device and uploads it to a Note that has already reached the backend's queue. */
export function useAddImage() {
  const db = useDatabase();

  return async (noteId: string): Promise<AddImageResult> => {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    const asset = picked.canceled ? undefined : picked.assets[0];
    if (!asset) return null;

    const id = await newId(db);
    // The Note's own create must have gone up first, or the backend has no Note to attach to.
    await settleUploads(db);
    const image = { uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg' };
    for (let attempt = 0; ; attempt++) {
      const res = await api.uploadAttachment(noteId, id, image);
      if (res.outcome === 'applied') return { id };
      if (res.outcome === 'rejected')
        return {
          error:
            res.reason === 'too_large'
              ? 'tooLarge'
              : res.reason === 'not_an_image'
                ? 'notAnImage'
                : 'failed',
        };
      const wait = RETRY_WAITS_MS[attempt];
      if (wait === undefined) return { error: 'failed' };
      await sleep(wait);
    }
  };
}

/** What `useAddImage` returns, for the editor a screen hands it to. */
export type AddImage = ReturnType<typeof useAddImage>;
