import { route, hashPass, goodPass, checkPass, openSession } from '@/server/auth';
import { tx, Refus } from '@/server/db';
// Remplace le mot de passe provisoire et ferme toutes les sessions ouvertes avec lui.
export const POST = route(async (req, user) => {
  if (!user.must_change) throw new Refus('Ton mot de passe est déjà choisi. Change-le dans Réglages.', 409);
  const next = goodPass((await req.json()).password), pass = await hashPass(next);
  await tx(async c => { const [u] = await c.q('select pass, must_change from users where id = $1 for update', [user.id]); if (!u.must_change) throw new Refus('Ton mot de passe est déjà choisi.', 409); if (await checkPass(next, u.pass)) throw new Refus('Choisis un mot de passe différent du provisoire.'); await c.q('update users set pass = $2, must_change = false, temp_until = null where id = $1', [user.id, pass]); await c.q('delete from sessions where user_id = $1', [user.id]); await c.q("insert into audit (user_id, action, tbl, row_id) values ($1, 'mot de passe choisi', 'users', $2)", [user.id, String(user.id)]); });
  await openSession(user.id);
}, { write: true, temp: true });
