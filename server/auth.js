import { randomBytes, scrypt as _s, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { q, Refus } from './db.js';
const scrypt = promisify(_s), OPT = { N: 32768, r: 8, p: 1, maxmem: 80e6 }, COOKIE = 'gf_session', DAYS = 30;
export const sha = s => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export async function hashPass(p) { const s = randomBytes(16); return 'scrypt$' + s.toString('base64') + '$' + (await scrypt(p.normalize('NFKC'), s, 64, OPT)).toString('base64'); }
export async function checkPass(p, stored) { const [, s, h] = (stored || '').split('$'); if (!h) return false; const a = Buffer.from(h, 'base64'), b = await scrypt(p.normalize('NFKC'), Buffer.from(s, 'base64'), 64, OPT); return a.length === b.length && timingSafeEqual(a, b); }
export function goodPass(p) { if (typeof p !== 'string' || p.length < 10) throw new Refus('Choisis un mot de passe d’au moins 10 caractères.'); if (p.length > 200) throw new Refus('Mot de passe trop long.'); return p; }
export async function throttle(key, max = 8) { await q("delete from login_attempts where at < now() - interval '1 day'"); const [{ n }] = await q("select count(*)::int n from login_attempts where key = $1 and at > now() - interval '15 minutes'", [key]); if (n >= max) throw new Refus('Trop d’essais. Attends 15 minutes.', 429); }
export const missed = key => q('insert into login_attempts (key) values ($1)', [key]);
export async function ip() { return ((await headers()).get('x-forwarded-for') || 'local').split(',')[0].trim(); }
export async function openSession(id) { const t = newToken(); await q("delete from sessions where expires_at < now()"); await q('insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + $3::interval)', [sha(t), id, DAYS + ' days']); (await cookies()).set(COOKIE, t, { httpOnly: true, secure: process.env.NODE_ENV === 'production' && !process.env.INSECURE_COOKIE, sameSite: 'lax', path: '/', maxAge: DAYS * 86400 }); }
export async function closeSession() { const c = await cookies(), t = c.get(COOKIE)?.value; if (t) await q('delete from sessions where token_hash = $1', [sha(t)]); c.delete(COOKIE); }
export async function currentUser() { const t = (await cookies()).get(COOKIE)?.value; if (!t) return null; const [u] = await q('select u.id, u.email, u.name, u.role, u.must_change from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now() and u.active', [sha(t)]); return u || null; }
export async function sameOrigin() { const h = await headers(), o = h.get('origin'); if (!o || new URL(o).host !== (h.get('x-forwarded-host') || h.get('host'))) throw new Refus('Demande refusée.', 403); }
// Enveloppe commune des routes : erreurs lisibles, rien de technique vers l'écran
export function route(fn, { open, write, temp } = {}) { return async (req, ctx) => { try { if (write) await sameOrigin(); const user = open ? null : await currentUser(); if (!open && !user) return Response.json({ error: 'Connecte-toi.' }, { status: 401 }); if (user?.must_change && !temp) return Response.json({ error: 'Choisis d’abord ton mot de passe.', change: true }, { status: 428 }); const r = await fn(req, user, ctx); return r instanceof Response ? r : Response.json(r ?? { ok: true }, { headers: { 'cache-control': 'no-store' } }); } catch (e) {
  if (e instanceof Refus) return Response.json({ error: e.message }, { status: e.code });
  const m = /LOCKED/.test(e.message) ? 'Cette période est validée par le comptable. Elle ne se modifie plus : passe une écriture de correction à une date plus récente.' : /IMMUTABLE/.test(e.message) ? 'Une écriture validée ne se modifie pas.' : e.code === '23505' ? 'Ce numéro ou ce nom existe déjà.' : e.code === '23503' ? 'Cet élément est utilisé ailleurs. Archive-le plutôt.' : null;
  if (m) return Response.json({ error: m }, { status: 409 }); console.error(e); return Response.json({ error: 'Problème côté serveur. Rien n’a été enregistré. Réessaie.' }, { status: 500 }); } }; }
