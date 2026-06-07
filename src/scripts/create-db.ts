import { Client } from 'pg';
import { config } from '../config';

const TARGET_DB = 'cache_aside_lab';

async function main(): Promise<void> {
  const url = new URL(config.databaseUrl);
  url.pathname = '/postgres';

  const client = new Client({ connectionString: url.toString(), connectionTimeoutMillis: 3000 });
  await client.connect();
  try {
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [TARGET_DB]);
    if (exists.rowCount === 0) {
      await client.query(`CREATE DATABASE ${TARGET_DB}`);
      console.log(`Database "${TARGET_DB}" created.`);
    } else {
      console.log(`Database "${TARGET_DB}" already exists.`);
    }
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error('Failed to create database:', e.message);
  process.exit(1);
});
