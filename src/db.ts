import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import { config } from './config';
import { incDbQuery } from './metrics';

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  connectionTimeoutMillis: 3000,
});

pool.on('error', (err) => {
  console.error('Erro inesperado no pool do Postgres:', err.message);
});

// Instrumented wrapper: counts every application query (the "DB queries" metric).
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<QueryResult<T>> {
  incDbQuery();
  return pool.query<T>(text, params);
}

export async function pingDb(): Promise<boolean> {
  const r = await pool.query<{ ok: number }>('SELECT 1 AS ok');
  return r.rows[0]?.ok === 1;
}
