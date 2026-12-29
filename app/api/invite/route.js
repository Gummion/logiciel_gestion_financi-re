import { route, throttle, missed, ip, sha, hashPass, goodPass, openSession } from '@/server/auth';
import { q, tx, Refus } from '@/server/db';
export const POST = route(async req => {
  const p = await req.json(), k = 'inv:' + await ip(); await throttle(k, 20); const h = sha(String(p.token || '')), find = "select * from invites where token_hash = $1 and used_at is null and expires_at > now()";
  const [v] = await q(find, [h]); if (!v) { await missed(k); throw new Refus('Ce lien a déjà servi ou a expiré. Demande-en un nouveau.', 410); } if (!p.accept) return { role: v.role, reset: !!v.user_id };
  const pass = await hashPass(goodPass(p.password)), email = String(p.email || '').trim().toLowerCase(), name = String(p.name || '').trim().slice(0, 80); if (!v.user_id && (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) throw new Refus('Écris ton nom et un email valide.');
  const id = await tx(async c => { const [w] = await c.q(find + ' for update', [h]); if (!w) throw new Refus('Ce lien a déjà servi.', 410); let id = w.user_id; if (id) { await c.q('update users set pass = $2, must_change = false, temp_until = null where id = $1', [id, pass]); await c.q('delete from sessions where user_id = $1', [id]); } else { if (w.role === 'owner' && (await c.q("select 1 from users where role = 'owner'")).length) throw new Refus('Le propriétaire existe déjà.', 409); [{ id }] = await c.q('insert into users (email, name, role, pass) values ($1,$2,$3,$4) returning id', [email, name, w.role, pass]); for (const n of w.nodes) await c.q('insert into node_access select id, $2 from nodes where id = $1', [n, id]); } await c.q('update invites set used_at = now() where token_hash = $1', [h]); return id; });
  await openSession(id);
}, { open: true, write: true });
