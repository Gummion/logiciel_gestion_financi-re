// Rappel quotidien par email au propriétaire. Inactif tant que RESEND_API_KEY et MAIL_FROM ne sont pas remplis.
import { q } from './db.js';
import { loadAll } from './state.js';
import { alerts } from '../lib/alerts.js';
export async function digest() {
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) return { sent: 0, reason: 'email non configuré' };
  const S = await loadAll(); S.now = new Date(); const L = alerts(S).filter(a => a.mail); if (!L.length) return { sent: 0 }; const [o] = await q("select email from users where role = 'owner' and active");
  if (!o) return { sent: 0 }; const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ from: process.env.MAIL_FROM, to: o.email, subject: `Finances : ${L.length} point${L.length > 1 ? 's' : ''} à voir`, text: L.map(a => '- ' + a.title + ' : ' + a.text).join('\n') }) }); if (!r.ok) throw new Error('Envoi refusé ' + r.status); return { sent: 1 };
}
