// Lancé avant chaque construction : applique une seule fois chaque fichier numéroté de db/.
import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) { console.log('Base non reliée : DATABASE_URL absente, installation sautée.'); process.exit(0); }
const c = new pg.Client({ connectionString: url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, ''), ssl: /neon\.tech/.test(url) ? { rejectUnauthorized: true } : undefined });
await c.connect();
try {
  await c.query('begin'); await c.query('select pg_advisory_xact_lock(4710)'); await c.query('create table if not exists migrations (name text primary key, at timestamptz not null default now())');
  const done = new Set((await c.query('select name from migrations')).rows.map(r => r.name)), dir = new URL('.', import.meta.url); let n = 0;
  for (const f of readdirSync(dir).filter(f => /^\d{3}-.*\.sql$/.test(f)).sort()) if (!done.has(f)) { await c.query(readFileSync(new URL(f, dir), 'utf8')); await c.query('insert into migrations (name) values ($1)', [f]); n++; }
  await c.query('commit'); console.log(n ? `Base mise à jour : ${n} étape(s).` : 'Base déjà à jour.');
} catch (e) { await c.query('rollback'); throw e; } finally { await c.end(); }
