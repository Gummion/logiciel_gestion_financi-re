// Le passé et « qui doit à qui » : une seule source pour l'écran, l'accueil et le serveur.
import * as C from './core.js';
const r2 = C.r2, now = S => C.iso(S.now || new Date());
const f = v => Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0') + ' DA';
export const PRE = { co: [['Loyer', 'c613'], ['Salaires', 'c631'], ['Électricité, eau', 'c607'], ['CNAS, CASNOS', 'c635'], ['Impôts, taxes', 'c645'], ['Matières', 'c601'], ['Emballages', 'c602'], ['Comptable, avocat', 'c622'], ['Publicité', 'c623'], ['Transport', 'c624'], ['Machine', 'i215'], ['Autre', 'c628']], me: [['Loyer, maison', 'p2'], ['Courses', 'p1'], ['Santé', 'p3'], ['Famille', 'p4'], ['Transport', 'p5'], ['Autre', 'p9']] };
export const monthName = m => `${C.MONTHS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
export const ofMonth = m => (/^[ao]/.test(C.MONTHS[+m.slice(5, 7) - 1]) ? 'd’' : 'de ') + monthName(m);
// Fin du mois choisi, sans jamais dépasser aujourd'hui
export const lastDay = (m, t) => { const d = C.addDays(C.addMonths(m + '-01', 1), -1); return d > t ? t : d; };
// Mois déjà notés pour une même charge, payés ou non
export function noted(S, x) {
  const k = C.norm(x.label).trim(), same = (e, c, l) => e === x.entity && (c || '') === (x.cat || '') && !!k && C.norm(l).startsWith(k), M = {};
  S.txs.forEach(t => { if (t.type === 'out' && !t.invoiceId && same(t.entity, t.cat, t.label)) M[t.date.slice(0, 7)] = 'paid'; });
  S.invoices.forEach(v => { if (v.past && v.kind === 'purchase' && same(v.entity, v.cat, (v.lines[0] || {}).d)) M[v.date.slice(0, 7)] = !v.unknown && C.invTotals(v, C.rules(S)).total - C.invPaid(S, v.id) <= 1 ? 'paid' : v.by ? 'other' : 'open'; });
  return M;
}
// Emprunt déclaré à l'origine des soldes et pas encore rendu
export const oldLoan = (S, e) => r2(S.accounts.filter(a => a.entity === e && a.openingDate).reduce((s, a) => s + (a.origin || []).filter(o => o.acc === '164').reduce((q, o) => q + o.v, 0), 0) - S.txs.filter(t => t.entity === e && t.cat === 'o164' && !t.loanId).reduce((s, t) => s + C.dzd(t), 0));
// Argent de départ dont la provenance n'est pas dite
export const noOrigin = (S, e) => r2(S.accounts.filter(a => a.entity === e && a.openingDate).reduce((s, a) => s + a.opening * (a.openingRate || C.fxNow(S, a.cur)) - (a.origin || []).reduce((q, o) => q + o.v, 0), 0));
/* Une ligne = une dette entre une poche (« me » ou une société) et quelqu'un.
   dir « owe » : la poche doit. dir « due » : on doit à la poche. */
export function whoOwes(S) {
  const R = C.rules(S), reel = e => C.ent(S, e).regime === 'reel', pk = e => reel(e) ? e : 'me', M = {}, t = now(S);
  const add = (pocket, dir, who, kind, it) => { const key = [pocket, dir, kind, C.norm(who).trim()].join('~'), g = M[key] || (M[key] = { key, pocket, dir, who, kind, amount: 0, unknown: 0, items: [] }); g.amount = r2(g.amount + (it.rest || 0)); if (it.unknown) g.unknown++; g.items.push({ ...it, late: !!it.due && it.due < t }); };
  S.invoices.forEach(v => { if (!/^(sale|purchase)$/.test(v.kind)) return; const rest = r2(C.invTotals(v, R).total - C.invPaid(S, v.id)); if (!v.unknown && rest <= 1) return; add(pk(v.entity), v.kind === 'sale' ? 'due' : 'owe', v.party, 'party', { t: 'inv', id: v.id, entity: v.entity, label: v.past ? (v.lines[0] || {}).d || 'Ancienne somme' : 'Facture ' + v.no, date: v.date, due: v.due, rest: v.unknown ? 0 : rest, unknown: !!v.unknown, past: !!v.past, by: v.by }); });
  (S.lends || []).forEach(l => { if (l.kind === 'own') return; const s = C.lendState(S, l); if (s.left <= .009) return; const a = C.accById(S, l.from || l.to); add('me', l.kind === 'out' ? 'due' : 'owe', l.person, 'party', { t: 'lend', id: l.id, entity: (a || {}).entity, label: l.note || (l.kind === 'out' ? 'Argent prêté' : 'Argent emprunté'), date: s.date, due: l.due, rest: r2(s.left * C.fxNow(S, (a || {}).cur)), past: !!l.past }); });
  (S.loans || []).forEach(l => { if (l.from) return; const s = C.loanState(S, l); if (s.left > .5) add(pk(l.to), 'owe', l.lender, 'loan', { t: 'loan', id: l.id, entity: l.to, label: 'Prêt avec contrat', date: l.start, rest: s.left }); });
  S.cfg.entities.filter(e => e.regime === 'reel' && !e.archived && !e.hidden).forEach(e => {
    const v = C.associate(S, e.id); if (Math.abs(v) > 1) add(e.id, v > 0 ? 'owe' : 'due', 'Toi', 'assoc', { t: 'assoc', id: e.id, entity: e.id, label: v > 0 ? 'Ce que tu as avancé ou payé pour elle, moins ce qu’elle t’a rendu' : 'Ce qu’elle a payé pour toi', rest: Math.abs(v) });
    const b = oldLoan(S, e.id); if (b > 1) add(e.id, 'owe', (((S.settings || {}).past || {}).lender || {})[e.id] || '', 'bank', { t: 'bank', id: e.id, entity: e.id, label: 'Emprunté avant tes soldes de départ', rest: b });
  });
  (S.obligations || []).forEach(o => { if (o.status === 'late' && /fiscal|social/i.test(o.grp)) add(o.entity ? pk(o.entity) : 'me', 'owe', /social/i.test(o.grp) ? 'CNAS ou CASNOS' : 'Impôts', 'tax', { t: 'tax', id: o.id, entity: o.entity, label: o.title, due: o.due, rest: o.amount || 0, unknown: !(o.amount > 0) }); });
  return Object.values(M).map(g => ({ ...g, items: g.items.sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1) })).sort((a, b) => b.amount - a.amount);
}
export const poche = (S, k) => k === 'me' ? 'Toi' : C.ent(S, k).name || k;
export function phrase(S, g) {
  const n = poche(S, g.pocket), v = g.amount > 0 ? f(g.amount) + (g.unknown ? ', au moins' : '') : 'un montant à demander', w = g.who || (g.kind === 'bank' ? 'un prêteur à nommer' : 'quelqu’un');
  if (g.kind === 'tax') return `${g.pocket === 'me' ? 'Tu dois' : n + ' doit'} ${v} ${g.who === 'Impôts' ? 'aux impôts' : 'à la ' + g.who}`;
  if (C.norm(g.who) === 'toi') return g.dir === 'owe' ? `${n} te doit ${v}` : `Tu dois ${v} à ${n}`;
  if (g.pocket === 'me') return g.dir === 'owe' ? `Tu dois ${v} à ${w}` : `${w} te doit ${v}`;
  return g.dir === 'owe' ? `${n} doit ${v} à ${w}` : `${w} doit ${v} à ${n}`;
}
// Après un geste : la dette qui a le plus bougé, en une phrase
export function change(S0, S1) {
  const A = Object.fromEntries(whoOwes(S0).map(g => [g.key, g])), B = whoOwes(S1), seen = new Set(B.map(g => g.key)), d = B.map(g => ({ g, d: Math.abs(g.amount - (A[g.key] || { amount: 0 }).amount) + (g.unknown !== (A[g.key] || { unknown: 0 }).unknown ? 1 : 0) })).concat(Object.values(A).filter(g => !seen.has(g.key)).map(g => ({ g, d: g.amount + g.unknown, gone: true }))).filter(x => x.d > .9).sort((a, b) => b.d - a.d)[0];
  if (!d) return ''; if (!d.gone) return phrase(S1, d.g) + '.'; const n = poche(S0, d.g.pocket); return C.norm(d.g.who) === 'toi' ? `Toi et ${n}, vous êtes quittes.` : `C’est réglé entre ${n === 'Toi' ? 'toi' : n} et ${d.g.who || 'ce prêteur'}.`;
}
// Répartit un règlement sur les sommes les plus anciennes
export function spread(items, amount) { let left = r2(amount); const L = []; for (const i of items) { if (i.unknown || !(i.rest > 0) || !/^(inv|lend)$/.test(i.t)) continue; const v = r2(Math.min(left, i.rest)); if (v > 0) { L.push({ ...i, pay: v }); left = r2(left - v); } } return { L, left }; }
// Ce qu'il reste à faire pour que le passé soit propre
export function todoPast(S) {
  const L = [], W = whoOwes(S), P = (S.settings || {}).past || {}, inbox = S.txs.filter(t => t.status === 'inbox').length, unk = W.filter(g => g.kind !== 'tax').reduce((s, g) => s + g.unknown, 0);
  S.plans.filter(p => p.dir === 'out' && p.freq === 'month' && !(P.done || {})[p.id] && !Object.keys(noted(S, p)).length).forEach(p => L.push({ k: 'plan', id: p.id, t: `${p.label} : dis quels mois sont payés`, plan: p }));
  W.filter(g => g.kind === 'bank' && !g.who).forEach(g => L.push({ k: 'lender', id: g.pocket, t: `À qui ${poche(S, g.pocket)} doit-elle ${f(g.amount)} ?` }));
  S.cfg.entities.filter(e => e.regime === 'reel' && !e.archived && !e.hidden).forEach(e => { const v = noOrigin(S, e.id); if (v > 1) L.push({ k: 'origin', id: e.id, t: `${f(v)} de ${e.name} : dis d’où ils venaient` }); });
  if (unk) L.push({ k: 'unknown', t: `${unk} montant${unk > 1 ? 's' : ''} à demander` });
  if (inbox) L.push({ k: 'inbox', t: `${inbox} opération${inbox > 1 ? 's' : ''} à ranger` });
  return L;
}
