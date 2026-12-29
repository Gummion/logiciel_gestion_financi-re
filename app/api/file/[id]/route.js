import { route } from '@/server/auth';
import { q, Refus } from '@/server/db';
import { stateFor } from '@/server/state';
export const GET = route(async (req, user, ctx) => { const { id } = await ctx.params; if (!/^[0-9a-f-]{36}$/.test(id)) throw new Refus('Fichier introuvable.', 404); const [f] = await q('select * from files where id = $1', [id]); if (!f) throw new Refus('Fichier introuvable.', 404);
  if (user.role !== 'owner' && f.created_by !== user.id) { const S = await stateFor(user); if (![...S.txs.flatMap(t => t.files.map(file => ({ file }))), ...S.voided.flatMap(t => t.files.map(file => ({ file }))), ...S.waiting, ...S.lends.flatMap(l => Object.values(l.papers)), ...S.obligations, ...S.tasks, ...S.checks, ...S.loans.flatMap(l => Object.values(l.papers))].some(x => x.file === id)) throw new Refus('Fichier introuvable.', 404); }
  return new Response(f.data, { headers: { 'content-type': f.mime, 'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'cache-control': 'private, no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; sandbox", 'x-content-type-options': 'nosniff' } }); });
