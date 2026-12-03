import type { PgBoss } from 'pg-boss';
import type { Clock } from './clock/clock.ts';

export type JobHandler = (payload: unknown) => Promise<void>;

// A domain job is tied to a Clock time (ADR 0012): its due time travels in the payload,
// and when it runs it checks the Clock and waits again if that time has not come.
export type Jobs = {
  register(kind: string, handler: JobHandler): Promise<void>;
  schedule(kind: string, dueAt: Date, payload: unknown): Promise<void>;
  // Test control: run every queued job of every registered kind that is due on the Clock.
  runDue(): Promise<number>;
  pending(kind: string): Promise<number>;
  // Poll for jobs in the background. Only with the system Clock.
  startWorkers(): Promise<void>;
};

type Envelope = { dueAt: string; payload: unknown };

export function createJobs(deps: {
  boss: PgBoss;
  clock: Clock;
  // true: pg-boss holds a job until its due time (system Clock). false: a job is
  // fetchable at once and only runDue() decides whether it is due (fixed Clock).
  deferred: boolean;
}): Jobs {
  const { boss, clock } = deps;
  const handlers = new Map<string, JobHandler>();
  let workersOn = false;

  const send = async (kind: string, envelope: Envelope) => {
    const wait = Math.max(
      0,
      Math.ceil(
        (new Date(envelope.dueAt).getTime() - clock.now().getTime()) / 1000,
      ),
    );
    await boss.send(kind, envelope, deps.deferred ? { startAfter: wait } : {});
  };

  // true when the handler ran; false when the time has not come and the job was queued again.
  const runJob = async (kind: string, data: Envelope): Promise<boolean> => {
    if (clock.now().getTime() < new Date(data.dueAt).getTime()) {
      await send(kind, data);
      return false;
    }
    const handler = handlers.get(kind);
    if (!handler) throw new Error(`no handler registered for job kind ${kind}`);
    await handler(data.payload);
    return true;
  };

  const startWorker = async (kind: string) => {
    await boss.work<Envelope>(kind, async ([job]) => {
      if (job) await runJob(kind, job.data);
    });
  };

  return {
    async register(kind, handler) {
      handlers.set(kind, handler);
      await boss.createQueue(kind);
      if (workersOn) await startWorker(kind);
    },

    async schedule(kind, dueAt, payload) {
      await send(kind, { dueAt: dueAt.toISOString(), payload });
    },

    async runDue() {
      let ran = 0;
      const errors: unknown[] = [];
      for (const kind of handlers.keys()) {
        // Large enough to take every queued job of a kind in one fetch (a test queue stays tiny).
        const batch = await boss.fetch<Envelope>(kind, { batchSize: 1000 });
        for (const job of batch) {
          try {
            if (await runJob(kind, job.data)) ran++;
            await boss.complete(kind, job.id);
          } catch (err) {
            // Fail only this job and carry on, so the rest of the fetched batch is not stranded.
            await boss.fail(kind, job.id, {
              message: err instanceof Error ? err.message : String(err),
            });
            errors.push(err);
          }
        }
      }
      if (errors.length === 1) throw errors[0];
      if (errors.length > 1)
        throw new AggregateError(errors, `${errors.length} jobs failed`);
      return ran;
    },

    async pending(kind) {
      return (await boss.findJobs(kind, { queued: true })).length;
    },

    async startWorkers() {
      workersOn = true;
      for (const kind of handlers.keys()) await startWorker(kind);
    },
  };
}
