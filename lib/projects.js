// Projets, enveloppes, argent réservé. Fonctions pures.
import * as C from './core.js';
import { viewE } from './voie.js';
import { dues, taxLeft } from './future.js';
import { oldLoan, slices, dealOf } from './past.js';
const { r2 } = C;
const FIN = /^(101|106|455|164|131|467)$/; // capital, emprunts, avances : ce n'est ni un gain ni une dépense de projet
export const node = (S, id) => S.nodes.find(n => n.id === id);
export function nodeName(S, id) { const L = []; let n = node(S, id), i = 0; while (n && i++ < 8) { L.unshift(n.name); n = node(S, n.parent); } return L.join(' / '); }
export function family(S, id) { const F = new Set([id]); let k = 0; while (k !== F.size) { k = F.size; S.nodes.forEach(n => { if (F.has(n.parent)) F.add(n.id); }); } return F; }
export const share = (t, F) => (t.splits || []).reduce((s, x) => s + (F.has(x.n) ? x.pct : 0), 0) / 100;
export const isFinancing = t => !!t.lendId || FIN.test((C.CAT[t.cat] || {}).acc || '');
export function projectStats(S, id) {
  const F = family(S, id), n = node(S, id) || {}, cats = {}; let i = 0, o = 0, u = 0;
  S.txs.forEach(t => { if (t.type === 'transfer') return; const k = share(t, F); if (!k || isFinancing(t)) return; const v = C.dzd(t) * k; if (t.type === 'in') { i += v; u += (+t.units || 0) * k; } else o += v; const c = t.cat || 'w471o'; cats[c] = (cats[c] || 0) + v; });
  for (const c in cats) cats[c] = r2(cats[c]);
  const B = S.budgets.filter(b => F.has(b.node) && b.period === 'total'), bo = r2(B.filter(b => b.dir === 'out').reduce((s, b) => s + b.amount, 0)), bi = r2(B.filter(b => b.dir === 'in').reduce((s, b) => s + b.amount, 0));
  const price = +n.price || 0, unit = +n.unitCost || 0; i = r2(i); o = r2(o); u = r2(u); if (!u && price && i) u = Math.floor(i / price);
  const fixed = Math.max(bo, o), m = price - unit, even = m > 0 && fixed > 0 ? Math.ceil(fixed / m) : null, target = +n.target || 0;
  const minPrice = target > 0 ? r2(fixed / target + unit) : null;
  const used = bo ? o / bo : null;
  return { in: i, out: o, profit: r2(i - o), units: u, cats, lines: B, budgetOut: bo, budgetIn: bi, left: r2(bo - o), used, price, unit, target, fixed, even, minPrice, margin: price && minPrice != null ? r2((price - minPrice) / price * 100) : null, level: used == null ? 'none' : used > 1 ? 'over' : used >= .8 ? 'near' : 'ok' };
}
export function budgetActual(S, b) {
  const F = b.node ? family(S, b.node) : null, pre = b.period === 'total' ? '' : b.period; let v = 0;
  S.txs.forEach(t => { if (t.type !== b.dir || !(t.day || t.date).startsWith(pre) || (b.entity && t.entity !== b.entity) || (b.cat ? t.cat !== b.cat : isFinancing(t))) return; v += C.dzd(t) * (F ? share(t, F) : 1); });
  return r2(v);
}
export const periodLabel = p => p === 'total' ? 'Tout le projet' : p.length === 4 ? 'Année ' + p : C.MONTHS[+p.slice(5) - 1] + ' ' + p.slice(0, 4);
// Argent à ne pas toucher : impôts, factures fournisseurs et dépenses prévues d'ici n jours
export function reserved(S, ent, n = 30) {
  const today = C.iso(S.now || new Date()), end = C.addDays(today, n), L = [], R = C.rules(S);
  taxLeft(S, end).forEach(({ x: t, rest }) => { if (!ent || t.entity === ent) L.push({ what: t.title, v: rest, date: t.date, src: 'Impôts et cotisations' }); });
  (S.deals || []).filter(d => !d.closed && d.dir === 'owe' && (!ent || d.entity === ent)).forEach(d => slices(S, d).filter(x => x.date <= end).forEach(x => L.push({ what: 'Versement à ' + d.person, v: x.v, date: x.date, src: 'Accords' })));
  S.invoices.forEach(v => { if (dealOf(S, 'inv', v.id) || v.kind !== 'purchase' || (ent && v.entity !== ent) || (v.due || v.date) > end) return; const r = r2(C.invTotals(v, R).total - C.invPaid(S, v.id)); if (r > 1) L.push({ what: v.past ? `${v.lines[0].d}, ${v.party}` : 'Facture ' + v.party, v: r, date: v.due || v.date, src: 'Fournisseurs' }); });
  S.plans.filter(p => p.active !== false && p.dir === 'out' && (!ent || p.entity === ent)).forEach(p => dues(S, p, end).forEach(d => d.rest > 0 && L.push({ what: p.label, v: r2(d.rest * C.fxNow(S, (C.accById(S, p.accountId) || {}).cur)), date: d.date, src: 'Dépenses prévues' })));
  (S.loans || []).forEach(l => { if (ent ? l.to !== ent : l.from) return; C.loanDues(S, l).filter(x => x.date <= end).forEach(x => L.push({ what: 'Remboursement ' + (l.from ? C.ent(S, l.from).name : l.lender), v: x.tot, date: x.date, src: 'Prêts à rendre' })); });
  (S.lends || []).forEach(l => { if (l.kind === 'out' || !l.due || l.due > end || dealOf(S, 'lend', l.id)) return; const s = C.lendState(S, l), b = C.accById(S, l.to) || {}, a = C.accById(S, l.from) || {}; if (s.left > .009 && (ent ? b.entity === ent && a.entity !== ent : l.kind === 'in')) L.push({ what: 'Rendre à ' + (l.person || a.name), v: r2(s.left * C.fxNow(S, b.cur)), date: l.due, src: 'Prêts à rendre' }); });
  return { total: r2(L.reduce((s, x) => s + x.v, 0)), items: L.sort((a, b) => a.date < b.date ? -1 : 1) };
}
export function cash(S, ent) { const b = C.balances(S); return r2(S.accounts.filter(a => !ent || a.entity === ent).reduce((s, a) => s + b[a.id] * C.fxNow(S, a.cur), 0)); }
// Ce que la société peut verser au dirigeant en gardant 60 jours de charges connues et 2 mois de charges fixes
// Argent reçu dont on ne sait pas encore s'il faut le rendre : il reste dans la société
export const onHold = (S, ent) => C.ent(S, ent).regime !== 'reel' ? 0 : Math.max(0, r2(S.txs.filter(t => t.entity === ent && !t.past && /^(ok|inbox)$/.test(t.status) && !t.loanId && !t.lendId && ((t.type === 'in' && /^([ko]467|k164|k419|w471i)$/.test(t.cat)) || (t.type === 'out' && /^(o467|o164)$/.test(t.cat)))).reduce((s, t) => s + (t.type === 'in' ? 1 : -1) * C.dzd(t), 0)));
export function canPay(S0, ent) { const S = viewE(S0, ent), c = cash(S, ent), r = reserved(S, ent, 60).total, f = S.plans.filter(p => p.active !== false && p.dir === 'out' && p.entity === ent && p.freq !== 'once').reduce((s, p) => s + p.amount * ({ week: 52 / 12, month: 1, quarter: 1 / 3, year: 1 / 12 }[p.freq]), 0); const loan = C.ent(S, ent).regime === 'reel' ? Math.max(0, oldLoan(S, ent)) : 0; const hold = onHold(S, ent); return { cash: c, reserved: r, fixed: r2(f), loan, hold, amount: Math.max(0, Math.floor((c - r - 2 * f - loan - hold) / 100) * 100) }; } // l'argent emprunté n'est jamais à prendre
