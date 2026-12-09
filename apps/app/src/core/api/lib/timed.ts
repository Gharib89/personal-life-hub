/** No answer to act on: a failed request, a timeout or no session. The caller tries again. */
export type Transient = { outcome: 'transient'; reason: string };

/** Runs `request` with a signal that aborts after `timeoutMs`; a throw, the abort among them, is transient. */
export async function timed<T>(
  timeoutMs: number,
  request: (signal: AbortSignal) => Promise<T | Transient>,
): Promise<T | Transient> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await request(controller.signal);
  } catch (err) {
    const reason = controller.signal.aborted
      ? `timed out after ${timeoutMs} ms`
      : err instanceof Error
        ? err.message
        : String(err);
    return { outcome: 'transient', reason };
  } finally {
    clearTimeout(timer);
  }
}
