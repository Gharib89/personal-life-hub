import type pg from 'pg';

// Runs fn in one transaction: commit when it returns, roll back when it throws.
// A fn that only read and returns early commits nothing.
export async function withTransaction<T>(
  pool: pg.Pool,
  fn: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    // A failed rollback (a dead connection) must not hide the error that got us here.
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
