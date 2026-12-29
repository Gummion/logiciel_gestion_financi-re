// Lancé avant chaque construction : installe la base si elle est vide, sinon ne touche à rien.
import { readFileSync } from 'node:fs';
import pg from 'pg';
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) { console.log('Base non reliée : DATABASE_URL absente, installation sautée.'); process.exit(0); }
const neon = /neon\.tech/.test(url), c = new pg.Client({ connectionString: url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, ''), ssl: neon ? { rejectUnauthorized: true } : undefined });
await c.connect();
try { await c.query('begin'); await c.query('select pg_advisory_xact_lock(4710)'); const { rows: [r] } = await c.query("select to_regclass('public.users') t"); if (r.t) console.log('Base déjà installée.'); else { for (const f of ['schema.sql', 'seed.sql']) await c.query(readFileSync(new URL(f, import.meta.url), 'utf8')); console.log('Base installée.'); } await c.query('commit'); } catch (e) { await c.query('rollback'); throw e; } finally { await c.end(); }
