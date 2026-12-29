import pg from 'pg';
pg.types.setTypeParser(1082, v => v);            // date : texte AAAA-MM-JJ
pg.types.setTypeParser(1700, v => parseFloat(v)); // numeric : nombre
pg.types.setTypeParser(20, v => Number(v));       // bigint
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
export const pool = globalThis.__gfPool || (globalThis.__gfPool = new pg.Pool({ connectionString: url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, ''), ssl: /neon\.tech/.test(url) ? { rejectUnauthorized: true } : undefined, max: 4, idleTimeoutMillis: 10000 }));
export const q = async (text, vals) => (await pool.query(text, vals)).rows;
export async function tx(fn) { const c = await pool.connect(); try { await c.query('begin'); const r = await fn({ q: async (t, v) => (await c.query(t, v)).rows }); await c.query('commit'); return r; } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); } }
export class Refus extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }
