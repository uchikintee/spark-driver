import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const embedded = [{
  name: '001_ledger_snapshot.sql',
  sql: `create table ledger_snapshot (
  id integer primary key,
  payload text not null,
  constraint ledger_snapshot_one check (id = 1)
);
`,
}];

export async function migrate() {
  const url = process.env.DATABASE_URL?.trim() ?? '';
  const names = (await readdir('migrations').catch(() => [])).filter((name) => name.endsWith('.sql')).sort();
  const files = names.length > 0
    ? await Promise.all(names.map(async (name) => ({ name, sql: await readFile(`migrations/${name}`, 'utf8') })))
    : embedded;
  if (url === '' || files.length === 0) return;
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url });
  await client.connect();
  try {
    await client.query("set lock_timeout = '60s'");
    await client.query('select pg_advisory_lock(7272741)');
    await client.query(
      'create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())',
    );
    const done = new Set((await client.query('select name from schema_migrations')).rows.map((row) => row.name));
    for (const file of files.filter((item) => !done.has(item.name))) {
      await client.query('begin');
      try {
        await client.query(file.sql);
        await client.query('insert into schema_migrations (name) values ($1)', [file.name]);
        await client.query('commit');
      } catch (error) {
        await client.query('rollback');
        throw error;
      }
    }
  } finally {
    await client.end();
  }
}
