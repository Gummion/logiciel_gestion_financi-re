// Le passé et « qui doit à qui » : une seule source pour l'écran, l'accueil et le serveur.
import * as C from './core.js';
import { openDues } from './future.js';
// Charges prévues dont la date est passée, sans paiement noté
const openLate = S => (S.plans || []).length ? openDues(S, now(S)).filter(d => d.plan.dir === 'out' && d.plan.cat !== 'o164' && d.date < now(S)) : [];
const r2 = C.r2, now = S => C.iso(S.now || new Date());
const f = v => Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0') + ' DA';
export const PRE = { co: [['Loyer', 'c613'], ['Salaires', 'c631'], ['Électricité, eau', 'c607'], ['CNAS, CASNOS', 'c635'], ['TVA (G50)', 'ctva'], ['IBS', 'cibs'], ['Autre impôt', 'c645'], ['Matières', 'c601'], ['Emballages', 'c602'], ['Comptable, avocat', 'c622'], ['Publicité', 'c623'], ['Transport', 'c624'], ['Machine', 'i215'], ['Autre', 'c628']], me: [['Loyer, maison', 'p2'], ['Courses', 'p1'], ['Santé', 'p3'], ['Famille', 'p4'], ['Transport', 'p5'], ['Autre', 'p9']] };
export const monthName = m => `${C.MONTHS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
export const ofMonth = m => (/^[ao]/.test(C.MONTHS[+m.slice(5, 7) - 1]) ? 'd’' : 'de ') + monthName(m);
// Fin du mois choisi, sans jamais dépasser aujourd'hui
export const lastDay = (m, t) => { const d = C.addDays(C.addMonths(m + '-01', 1), -1); return d > t ? t : d; };
// Un salaire se suit personne par personne : octobre pour Amine ne ferme pas octobre pour Karim
export const perHead = c => c === 'c631';
export const isMe = (S, n) => { const k = C.norm(n).trim(), me = C.norm((S.me || {}).name || '').trim(); return !!k && (/^(moi|toi|moi meme)$/.test(k) || (!!me && (S.me || {}).role !== 'accountant' && (k === me || k === me.split(' ')[0]))); };
// Mois déjà notés pour une même charge, payés ou non. Sans personne : tous confondus.
// « Loyer » et « Loyer de l'atelier » : la même charge, dans les deux sens
const root = l => C.norm(short(l)).replace(new RegExp(`\\s+(de |d )(${C.MONTHS.map(C.norm).join('|')}) \\d{4}$`), '').trim(), alike = (a, b) => !!a && !!b && (a.startsWith(b) || b.startsWith(a));
export const short = l => String(l || '').replace(/^Salaires?(?=$|[ ,]).*$/i, 'Salaire');
export function noted(S, x) {
  const k = root(x.label), who = perHead(x.cat) ? nameKey(x.person) : '', same = (e, c, l, p) => (!who || nameKey(p) === who) && e === x.entity && (c || '') === (x.cat || '') && alike(root(l), k), M = {};
  S.txs.forEach(t => { if (t.type === 'out' && !t.invoiceId && same(t.entity, t.cat, t.label, t.party)) M[t.date.slice(0, 7)] = 'paid'; });
  S.invoices.forEach(v => { if (v.past && v.kind === 'purchase' && same(v.entity, v.cat, (v.lines[0] || {}).d, v.by ? v.of : v.party)) M[v.date.slice(0, 7)] = !v.unknown && C.invTotals(v, C.rules(S)).total - C.invPaid(S, v.id) <= 1 ? 'paid' : v.by ? 'other' : 'open'; });
  return M;
}
// Mois d'une charge prévue déjà notés dans le passé : ils ne se paient pas une deuxième fois
export function pastMonths(S, p) { const k = root(p.label), M = new Set(), sum = {}, R = C.rules(S), put = (d, v, unk) => { const m = d.slice(0, 7); sum[m] = (sum[m] || 0) + v; if (unk || !p.amount || sum[m] >= p.amount - 1) M.add(m); }, hit = (e, c, l) => e === p.entity && (c || '') === (p.cat || '') && alike(root(l), k); S.txs.forEach(t => { if (t.past && !t.invoiceId && hit(t.entity, t.cat, t.label)) put(t.date, C.dzd(t)); }); S.invoices.forEach(v => { if (v.past && hit(v.entity, v.cat, (v.lines[0] || {}).d)) put(v.date, C.invTotals(v, R).total, v.unknown); }); return { M, sum }; }
// Emprunt déclaré à l'origine des soldes et pas encore rendu
export const oldLoan = (S, e) => r2(S.accounts.filter(a => a.entity === e && a.openingDate).reduce((s, a) => s + (a.origin || []).filter(o => o.acc === '164').reduce((q, o) => q + o.v, 0), 0) + (+(((((S.settings || {}).past || {}).origin || {})[e] || {})['164']) || 0) + S.txs.filter(t => t.entity === e && !t.loanId && !t.past && /^[ok]164$/.test(t.cat)).reduce((s, t) => s + (t.cat === 'k164' ? 1 : -1) * C.dzd(t), 0));
// Argent de départ dont la provenance n'est pas dite
export const noOrigin = (S, e) => r2(S.accounts.filter(a => a.entity === e && a.openingDate).reduce((s, a) => s + a.opening * (a.openingRate || C.fxNow(S, a.cur)) - (a.origin || []).reduce((q, o) => q + o.v, 0), 0));
// Payé (+) ou encaissé (−) avant les soldes par la société, sans dire d'où venait ou où est parti l'argent
export function gapOf(S, e) { const own = k => (C.accById(S, k) || {}).entity === e, o = Object.values((((S.settings || {}).past || {}).origin || {})[e] || {}).reduce((s, v) => s + (+v || 0), 0); return r2(S.txs.filter(t => t.past).reduce((s, t) => { const v = C.valOf(S, t); return t.type === 'transfer' ? s + (own(t.accountId) ? v : 0) - (own(t.toId) ? v : 0) : own(t.accountId) ? s + (t.type === 'out' ? v : -v) : s; }, 0) - o); }
// Jour où tu as le plus dû à la société, dans les écritures
export function lowest(S, e) { let b = 0, low = { v: 0, d: '' }; const L = C.ledger(S, e), D = {}; L.forEach(x => x.lines.forEach(l => { if (l.acc === '455') D[x.date] = r2((D[x.date] || 0) + l.c - l.d); })); Object.keys(D).sort().forEach(d => { b = r2(b + D[d]); if (b < low.v) low = { v: b, d }; }); return low; }
// Même personne malgré un point, un espace ou un titre : « Mr. Ahmed », « Mr  Ahmed »
export const nameKey = n => { const k = C.norm(n).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return k.replace(/^(mr|mme|mlle|m|monsieur|madame|si|cheikh|hadj) (?=.)/, ''); };
// Accord « tant par mois » : ce qui reste, versement par versement, le plus ancien d'abord
export const restOf = (S, i) => { if (i.t === 'lend') { const l = (S.lends || []).find(x => x.id === i.id); return l ? r2(C.lendState(S, l).left * C.fxNow(S, (C.accById(S, l.from || l.to) || {}).cur)) : 0; } const v = S.invoices.find(x => x.id === i.id); return v && !v.unknown ? Math.max(0, r2(C.invTotals(v, C.rules(S)).total - C.invPaid(S, v.id))) : 0; };
export function slices(S, d) { const rest = r2(d.items.reduce((s, i) => s + restOf(S, i), 0)); let done = Math.max(0, r2(d.base - rest)), left = rest; const L = []; for (let n = 0; left > .009 && n < 400; n++) { let v = d.amount; const p = Math.min(done, v); done = r2(done - p); v = r2(Math.min(v - p, left)); if (v > .009) { L.push({ date: C.step(d.start, d.freq, n), v }); left = r2(left - v); } } return L; }
export const dealOf = (S, t, id) => (S.deals || []).find(d => !d.closed && d.items.some(i => i.t === t && i.id === id));
/* Une ligne = une dette entre une poche (« me » ou une société) et quelqu'un.
   dir « owe » : la poche doit. dir « due » : on doit à la poche. */
export function whoOwes(S) {
  const R = C.rules(S), reel = e => C.ent(S, e).regime === 'reel', pk = e => reel(e) ? e : 'me', M = {}, t = now(S);
  const add = (pocket, dir, who, kind, it) => { const key = [pocket, dir, kind, nameKey(who)].join('~'), g = M[key] || (M[key] = { key, pocket, dir, who, kind, amount: 0, unknown: 0, items: [] }); g.amount = r2(g.amount + (it.rest || 0)); if (it.unknown) g.unknown++; g.items.push({ ...it, late: !!it.due && it.due < t }); };
  S.invoices.forEach(v => { if (!/^(sale|purchase)$/.test(v.kind)) return; const rest = r2(C.invTotals(v, R).total - C.invPaid(S, v.id)); if (!v.unknown && rest <= 1) return; add(pk(v.entity), v.kind === 'sale' ? 'due' : 'owe', v.toMe ? 'Toi' : v.party, 'party', { t: 'inv', id: v.id, entity: v.entity, label: v.past ? (v.lines[0] || {}).d || 'Ancienne somme' : 'Facture ' + v.no, date: v.date, due: v.due, rest: v.unknown ? 0 : rest, unknown: !!v.unknown, past: !!v.past, by: v.by }); });
  (S.lends || []).forEach(l => { if (l.kind === 'own') return; const s = C.lendState(S, l); if (s.left <= .009) return; const a = C.accById(S, l.from || l.to); add('me', l.kind === 'out' ? 'due' : 'owe', l.person, (a || {}).cur && a.cur !== 'DZD' ? 'fx' : 'party', { cur: (a || {}).cur, raw: s.left, t: 'lend', id: l.id, entity: (a || {}).entity, label: l.note || (l.kind === 'out' ? 'Argent prêté' : 'Argent emprunté'), date: s.date, due: l.due, rest: r2(s.left * C.fxNow(S, (a || {}).cur)), past: !!l.past }); });
  // « Il me rend » : payé pour quelqu'un, moins ce qu'il a déjà rendu
  const B9 = {}; S.txs.forEach(x => { if (x.lendId || x.loanId || !x.party || !/^(o467|plo|k467|pli)$/.test(x.cat)) return; const k = pk(x.entity) + '~' + nameKey(x.party), g = B9[k] || (B9[k] = { p: pk(x.entity), who: x.party, v: 0, L: [] }); g.v = r2(g.v + (x.type === 'out' ? 1 : -1) * C.dzd(x)); g.L.push(x); }); Object.values(B9).forEach(g => { const O = g.L.filter(x => x.type === 'out').sort((a, b) => a.date < b.date ? -1 : 1); if (g.v > 1 && O.length) add(g.p, 'due', g.who, 'back', { t: 'back', id: O[0].id, ops: g.L.map(x => x.id), entity: O[0].entity, label: O.length > 1 ? `Payé pour ${g.who}, ${O.length} fois` : O[0].label, date: O[0].date, rest: g.v }); });
  openLate(S).forEach(d => add(pk(d.plan.entity), 'owe', d.plan.party || '', 'plan', { t: 'plan', id: d.plan.id + d.key, entity: d.plan.entity, label: d.plan.label, date: d.date, rest: r2(d.rest * C.fxNow(S, (C.accById(S, d.plan.accountId) || {}).cur)), unknown: d.unknown }));
  (S.loans || []).forEach(l => { if (l.from) return; const s = C.loanState(S, l); if (s.left > .5) add(pk(l.to), 'owe', l.lender, 'loan', { t: 'loan', id: l.id, entity: l.to, label: 'Prêt avec contrat', date: l.start, rest: s.left }); });
  S.cfg.entities.filter(e => e.regime === 'reel' && !e.archived && !e.hidden).forEach(e => {
    const v = C.associate(S, e.id); if (Math.abs(v) > 1) add(e.id, v > 0 ? 'owe' : 'due', 'Toi', 'assoc', { t: 'assoc', id: e.id, entity: e.id, label: v > 0 ? 'Ce que tu as avancé ou payé pour elle, moins ce qu’elle t’a rendu' : 'Ce qu’elle a payé pour toi', rest: Math.abs(v) });
    const b = oldLoan(S, e.id); if (b > 1) add(e.id, 'owe', (((S.settings || {}).past || {}).lender || {})[e.id] || '', 'bank', { t: 'bank', id: e.id, entity: e.id, label: 'Emprunté avant tes soldes de départ', rest: b, behind: r2(openDues(S, t).filter(d => d.plan.cat === 'o164' && d.plan.entity === e.id && d.date < t).reduce((s, d) => s + d.rest, 0)) });
  });
  const taxed = new Set(S.invoices.filter(v => v.past && v.kind === 'purchase' && /^(ctva|cibs|cifu|c645|c635|c656)$/.test(v.cat) && r2(C.invTotals(v, R).total - C.invPaid(S, v.id)) > 1).map(v => pk(v.entity)));
  (S.obligations || []).forEach(o => { if (o.status === 'late' && /fiscal|social/i.test(o.grp) && !taxed.has(o.entity ? pk(o.entity) : 'me')) add(o.entity ? pk(o.entity) : 'me', 'owe', /social/i.test(o.grp) ? 'CNAS ou CASNOS' : 'Impôts', 'tax', { t: 'tax', id: o.id, entity: o.entity, label: o.title, due: o.due, rest: o.amount || 0, unknown: !(o.amount > 0) }); });
  return Object.values(M).map(g => { const d = g.kind === 'party' && (S.deals || []).find(x => !x.closed && g.items.some(i => x.items.some(z => z.t === i.t && z.id === i.id))), sl = d ? slices(S, d) : []; return sl.length ? { ...g, deal: d, next: sl[0], last: sl[sl.length - 1], lateSum: r2(sl.filter(x => x.date < t).reduce((s, x) => s + x.v, 0)) } : g; }).map(g => ({ ...g, items: g.items.sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1) })).sort((a, b) => b.amount - a.amount);
}
export const poche = (S, k) => k === 'me' ? 'Toi' : C.ent(S, k).name || k;
export function phrase(S, g) {
  const n = poche(S, g.pocket), v = g.amount > 0 ? f(g.amount) + (g.unknown ? ', au moins' : '') : 'un montant à demander', w = g.who || (g.kind === 'plan' ? 'payer : ' + [...new Set(g.items.map(i => i.label))].slice(0, 3).join(', ') : g.kind === 'bank' ? 'un prêteur à nommer' : 'quelqu’un');
  if (g.kind === 'tax') return `${g.pocket === 'me' ? 'Tu dois' : n + ' doit'} ${v} ${g.who === 'Impôts' ? 'aux impôts' : 'à la ' + g.who}`;
  if (C.norm(g.who) === 'toi') return g.dir === 'owe' ? `${n} te doit ${v}${g.kind === 'party' ? ' de rémunération ou de charges' : ''}` : `Tu dois ${v} à ${n}`;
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
  S.cfg.entities.filter(e => e.regime === 'reel' && !e.archived && !e.hidden).forEach(e => { const v = noOrigin(S, e.id); if (v > 1) L.push({ k: 'origin', id: e.id, t: `Dis d’où viennent ${f(v)} sur les comptes de ${e.name}` }); const g = gapOf(S, e.id); if (Math.abs(g) > 1) L.push({ k: 'gap', id: e.id, t: g > 0 ? `${e.name} a payé ${f(g)} avant : d’où venait cet argent ?` : `${e.name} a encaissé ${f(g)} avant : où est parti cet argent ?` }); });
  const y = now(S).slice(0, 4), sx = x => C.ent(S, x.entity).regime === 'reel', oldVat = r2(S.invoices.filter(v => v.past && v.kind === 'sale' && sx(v)).reduce((s, v) => s + C.invTotals(v, C.rules(S)).tva, 0) + S.txs.filter(t => t.past && t.type === 'in' && !t.invoiceId && sx(t) && t.tvaRate).reduce((s, t) => s + C.tvaOf(S, t), 0)), old = S.txs.filter(t => t.past && !t.invoiceId && sx(t) && t.date.slice(0, 4) < y).length + S.invoices.filter(v => v.past && sx(v) && v.date.slice(0, 4) < y).length, vat = S.invoices.filter(v => v.vatAsk).length + S.txs.filter(t => t.past && t.type === 'in' && !t.invoiceId && sx(t) && C.isSale(t.cat) && !t.tvaRate).length, tax = S.txs.filter(t => t.past && /^(ctva|cibs)$/.test(t.cat)).length + S.invoices.filter(v => v.past && /^(ctva|cibs)$/.test(v.cat)).length, sig = [old, vat, tax, oldVat].join('-');
  if (P.books !== sig) { if (old) L.push({ k: 'books', sig, t: `Montre à ton comptable ${old} ligne${old > 1 ? 's' : ''} d’avant ${y} : ces années sont peut-être déjà déclarées` }); if (vat) L.push({ k: 'books', sig, id: 'v', t: `TVA à confirmer avec ton comptable sur ${vat} ancienne${vat > 1 ? 's' : ''} vente${vat > 1 ? 's' : ''}` }); if (oldVat) L.push({ k: 'books', sig, id: 'o', t: `${f(oldVat)} de TVA sur d’anciennes ventes : déjà déclarés ou pas ? Vois avec ton comptable` }); if (tax) L.push({ k: 'books', sig, id: 't', t: `TVA ou IBS d’avant : ton comptable doit les relier aux ventes de la même période` }); }
  S.cfg.entities.filter(e => e.regime === 'reel' && !e.archived && !e.hidden).forEach(e => { const l = lowest(S, e.id); if (l.v < -1 && C.associate(S, e.id) >= -1 && !(P.low || {})[e.id]) L.push({ k: 'low', id: e.id, t: `Le ${l.d.split('-').reverse().join('/')}, tu devais ${f(l.v)} à ${e.name} : vérifie les dates, puis demande à ton comptable` }); });
  if (unk) L.push({ k: 'unknown', t: `${unk} montant${unk > 1 ? 's' : ''} à demander` });
  if (inbox) L.push({ k: 'inbox', t: `${inbox} opération${inbox > 1 ? 's' : ''} à ranger` });
  return L;
}
