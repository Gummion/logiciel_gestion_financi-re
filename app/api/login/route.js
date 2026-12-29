import { route, throttle, missed, ip, checkPass, openSession, hashPass } from '@/server/auth';
import { q, Refus } from '@/server/db';
let dummy;
export const POST = route(async req => {
  const { email, password } = await req.json(), m = String(email || '').trim().toLowerCase(), a = 'ip:' + await ip(), b = 'mail:' + m; await throttle(a, 30); await throttle(b);
  const [u] = await q('select id, pass, active, must_change, temp_until < now() as late from users where email = $1', [m]); dummy = dummy || await hashPass('aucun-compte'); const good = await checkPass(String(password || ''), u ? u.pass : dummy);
  if (!u || !good || !u.active) { await missed(a); await missed(b); throw new Refus('Email ou mot de passe incorrect.', 401); } if (u.must_change && u.late) throw new Refus('Ce mot de passe provisoire a expiré. Demande un nouvel accès.', 401); await openSession(u.id); return { change: u.must_change };
}, { open: true, write: true });
