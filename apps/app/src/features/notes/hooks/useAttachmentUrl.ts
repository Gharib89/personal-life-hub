import { useEffect, useState } from 'react';
import { api } from '../../../core/auth';

// A link is signed for an hour; ask again well before it lapses while the image is on screen.
const REFRESH_MS = 50 * 60 * 1000;

export type AttachmentUrl =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'error' };

/** The signed link to an Attachment's image, fetched on mount and again every 50 minutes while mounted. */
export function useAttachmentUrl(id: string): AttachmentUrl {
  const [state, setState] = useState<AttachmentUrl>({ status: 'loading' });

  useEffect(() => {
    let live = true;
    setState({ status: 'loading' });
    const load = () =>
      api.attachmentUrl(id).then(
        (res) =>
          live &&
          // A failed refresh keeps the picture the User already sees until its link lapses.
          setState((prev) =>
            res.outcome === 'ok'
              ? { status: 'ready', url: res.url }
              : prev.status === 'ready'
                ? prev
                : { status: 'error' },
          ),
        () => live && setState({ status: 'error' }),
      );
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [id]);

  return state;
}
