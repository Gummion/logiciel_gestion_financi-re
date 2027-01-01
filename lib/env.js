// Le budget qui suit : chaque dinar déjà reçu a une place. Fonctions pures, aucune écriture comptable.
// Poche : une personne ou une société, avec ses propres comptes. Jamais de total entre deux poches.
import * as C from './core.js';
import { events, dues, outlook } from './future.js';
import { isFinancing, onHold } from './projects.js';
const { r2 } = C, now = S => C.iso(S.now || new Date()), mon = d => d.slice(0, 7), pos = v => Math.max(0, r2(v));
export const gap = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)), up10 = v => Math.ceil(r2(v) / 10 - 1e-9) * 10;
export const monthEnd = m => C.addDays(C.addMonths(m + '-01', 1), -1), nextMonth = (m, n = 1) => mon(C.addMonths(m + '-01', n));
const alive = S => S.cfg.entities.filter(e => !e.hidden && !e.archived), dinars = (S, e) => S.accounts.filter(a => a.entity === e && a.cur === 'DZD' && !a.archived && !a.hidden);
export const pockets = S => alive(S).filter(e => dinars(S, e.id).length).sort((a, b) => (b.regime === 'perso') - (a.regime === 'perso')).map(e => e.id);
// Une activité d'auto-entrepreneur sans compte à elle vit dans la poche de la personne
export function own(S, P) { const E = new Set([P]); if (C.ent(S, P).regime === 'perso' && pockets(S)[0] === P) alive(S).filter(e => e.regime === 'ifu' && !dinars(S, e.id).length).forEach(e => E.add(e.id)); return E; }
// Combien mettre par mois : les mois avant celui du paiement, celui-ci compris, au moins un
export const perMonth = (left, m, due) => !(left > 0) ? 0 : Math.min(r2(left), up10(left / Math.max(1, gap(m, mon(due)))));
const rolled = (e, m) => { let d = e.due; if (d && e.every > 0) for (let n = 1; mon(d) < m && n < 400; n++) d = C.addMonths(e.due, e.every * n); return d; };
const SRC = /^(Facture|Impôt|Obligation|Accord|Prêt)$/, memo = new WeakMap();
// L'argent à préciser qui est encore là : le solde le plus bas depuis qu'il est arrivé. Une vente reçue après reste libre.
function heldOf(S, P, ids, cash) {
  const h = onHold(S, P); if (!(h > 0) || !(cash > 0)) return 0; const D = {}, day = d => D[d] = D[d] || { net: 0, go: 0, back: 0 }; let at = '';
  S.txs.forEach(x => { if (x.past) return; const v = C.dzd(x); if (x.type === 'transfer') { const a = ids.has(x.accountId), z = ids.has(x.toId); if (a && !z) { day(x.date).net -= v; day(x.date).go += v; } if (z && !a) { day(x.date).net += v; day(x.date).back += v; } return; } if (!ids.has(x.accountId)) return; day(x.date).net += x.type === 'in' ? v : -v; if (x.entity === P && x.type === 'in' && /^([ko]467|k164|k419|w471i)$/.test(x.cat) && x.date > at) at = x.date; });
  const L = Object.keys(D).filter(d => d > at).sort(); let bal = r2(cash - L.reduce((s, d) => s + D[d].net, 0)), held = Math.min(h, pos(bal)), lost = 0;
  // Viré ailleurs puis revenu : c'est toujours le même argent à préciser
  L.forEach(d => { const x = D[d], was = held; bal = r2(bal + x.net); held = Math.min(held, pos(bal)); lost += Math.min(was - held, x.go); const r = Math.min(x.back, lost, pos(bal) - held); held += r; lost -= r; }); return r2(held);
}
export function budget(S, P) { let M = memo.get(S); if (!M) memo.set(S, M = {}); return M[P] = M[P] || compute(S, P); }
function compute(S, P) {
  const t = now(S), m = mon(t), end = monthEnd(m), E = own(S, P), set = (S.settings || {})['env~' + P] || {}, from = set.start || m + '-01', all = dinars(S, P), A = all.filter(a => a.openingDate), ids = new Set(A.map(a => a.id)), every9 = new Set(all.map(a => a.id)), b = C.balances(S), cash = r2(A.reduce((s, a) => s + b[a.id], 0)), side = r2(A.reduce((s, a) => s + C.setAside(S, a.id), 0)), held = heldOf(S, P, ids, cash);
  const ENV = (S.envs || []).filter(e => e.entity === P && !e.closed), claim = new Map(ENV.flatMap(e => e.cats.map(c => [c, e.id]))), PL = S.plans.filter(p => p.active !== false && p.dir === 'out' && E.has(p.entity) && (!p.accountId || every9.has(p.accountId))), planBy = {}; PL.forEach(p => { if (p.cat && !claim.has(p.cat)) planBy[p.cat] = p.cat in planBy ? null : p.id; });
  const T = S.txs.filter(x => !x.past && x.type !== 'transfer' && ids.has(x.accountId) && x.date >= from && !x.lendId && !x.loanId), spent = {}, placed = {}, off = { inbox: { v: 0, ops: [] }, bills: { v: 0, ops: [] }, others: {}, cats: {} }, hit = {}, add = (o, k, q, v) => { (o[k] = o[k] || {})[q] = r2((o[k][q] || 0) + v); };
  T.forEach(x => {
    const K = C.CAT[x.cat] || {}, wait = x.status === 'inbox' || /^w/.test(x.cat || 'w'); if (x.type === 'in' && (wait || K.dir !== 'out')) return;
    const v = C.dzd(x) * (x.type === 'out' ? 1 : -1), q = mon(x.day && x.day >= from ? x.day : x.date), mine = E.has(x.entity), pk = x.planId && PL.some(p => p.id === x.planId) ? x.planId : !x.invoiceId && mine && planBy[x.cat], k = wait || x.invoiceId ? '' : pk && x.planId === pk ? 'p~' + pk : mine && claim.get(x.cat) || (pk ? 'p~' + pk : '');
    if (k) { add(spent, k, q, v); (hit[k] = hit[k] || []).push(x.part || x.id); return; } if (q !== m) return;
    const g = wait ? off.inbox : x.invoiceId ? off.bills : !mine ? off.others[x.entity] = off.others[x.entity] || { v: 0, ops: [] } : off.cats[x.cat] = off.cats[x.cat] || { v: 0, ops: [] }; g.v = r2(g.v + v); g.ops.push(x.part || x.id);
  });
  (S.envMoves || []).filter(x => x.entity === P).forEach(x => add(placed, x.k, mon(x.date), x.amount));
  // Mois après mois : le reste positif passe au mois suivant, un dépassement ne se reporte pas deux fois
  const fold = k => { let c = 0, H = []; for (let q = mon(from), n = 0; q <= m && n < 400; q = nextMonth(q), n++) { const carry = pos(c), pl = (placed[k] || {})[q] || 0, sp = (spent[k] || {})[q] || 0; c = r2(carry + pl - sp); H.push({ m: q, carry, placed: pl, spent: sp, rest: c }); } return H.length ? H : [{ m, carry: 0, placed: 0, spent: 0, rest: 0 }]; };
  const line = (k, x) => {
    const H = fold(k), h = H[H.length - 1], target = x.amount, L = { k, ...x, hist: H, ...h, ops: [...new Set(hit[k] || [])], per: 0 };
    if (target > 0) L.per = x.now ? pos(target - h.carry) : x.due ? perMonth(target - h.carry, m, x.due) : 0;
    L.goal = L.per; if (x.kind === 'plan' && x.now && target > 0 && h.spent >= target - 1) L.settled = true; const want = pos(L.per - h.placed); L.want = pos(want + Math.min(0, h.rest)); L.over = pos(-(h.rest + want)); L.short = L.over > .5;
    if (!x.now && x.due && target > 0 && x.begin) { const N = Math.max(1, gap(mon(x.begin), mon(x.due))), done = Math.max(0, gap(mon(x.begin), m)); L.late = pos(Math.min(target, target * done / N) - h.carry - Math.max(0, h.placed - L.per)); if (L.late < 10) L.late = 0; L.due9 = mon(x.due) <= m; }
    return L;
  };
  const lines = [...PL.map(p => {
    const D = dues(S, p, C.addDays(end, 400)), fx = C.fxNow(S, (C.accById(S, p.accountId) || {}).cur), here = D.filter(d => (mon(d.date) === m && (!d.closed || d.paid > 0)) || (d.date < m + '-01' && (d.rest > 0 || d.unknown))), next = D.find(d => d.date > end && (d.rest > 0 || d.unknown)), sum = here.reduce((s, d) => s + (mon(d.date) === m && mon(d.key) >= mon(from) ? d.closed ? d.paid : Math.max(d.amount, d.paid) : d.rest), 0) * fx;
    const base = { name: p.label, kind: 'plan', plan: p, cats: p.cat ? [p.cat] : [], pos: 0 }; if (here.length) return line('p~' + p.id, { ...base, now: true, amount: r2(sum), unknown: here.some(d => d.unknown), due: (here.find(d => d.rest > 0 || d.unknown) || here[0]).date, settled: here.every(d => !(d.rest > 0) && !d.unknown) });
    return next ? line('p~' + p.id, { ...base, now: false, amount: r2(next.rest * fx), unknown: next.unknown, due: next.date }) : null;
  }).filter(Boolean), ...ENV.map(e => { const due = rolled(e, m); return line(e.id, { name: e.name, kind: e.kind, env: e, cats: e.cats, pos: e.pos, now: e.kind === 'month', amount: e.amount || 0, unknown: !e.amount && (e.kind === 'month' || !!due), due: e.kind === 'later' ? due : '', begin: due && e.every > 0 && C.addMonths(due, -e.every) > e.start ? C.addMonths(due, -e.every) : e.start }); })];
  // Ce qui est dû sans enveloppe : factures, impôts, prêts à rendre
  const due9 = x => E.has(x.entity) && !x.pair && (x.v < 0 || x.unknown) && SRC.test(x.src) && !x.plan && !(claim.has(x.cat) && /^(Impôt|Obligation)$/.test(x.src)) && (!x.account || every9.has(x.account)) && !(x.own && ids.has(x.lend.from) && ids.has(x.lend.to)), EV = events(S, monthEnd(nextMonth(m, 11)), true).filter(due9), dueNow = EV.filter(x => x.date <= end), later = EV.filter(x => x.date > end), owed = r2(dueNow.reduce((s, x) => s - x.v, 0));
  const inEnv = r2(lines.reduce((s, l) => s + pos(l.rest), 0)), free = r2(cash - side - held - owed - inEnv);
  const parts = lines.filter(l => l.unknown || l.goal > 0 || l.kind === 'month').map(l => ({ k: l.k, name: l.name, kind: l.kind === 'later' || (l.kind === 'plan' && !l.now) ? 'later' : l.kind, v: l.unknown ? 0 : l.goal, unknown: !!l.unknown }));
  if (owed > 0 || dueNow.some(x => x.unknown)) parts.push({ k: 'due', name: 'Factures et sommes dues', kind: 'due', v: owed, unknown: dueNow.some(x => x.unknown) });
  const tax = later.filter(x => /^(Impôt|Obligation|Prêt|Accord|Facture)$/.test(x.src)); ['Impôt', 'x'].forEach(g => { const L = tax.filter(x => (x.src === 'Impôt') === (g === 'Impôt')); if (L.length) parts.push({ k: 'ahead' + g, name: g === 'Impôt' ? 'Impôts et cotisations à venir' : 'Autres sommes à payer plus tard', kind: 'ahead', v: r2(L.reduce((s, x) => s + perMonth(-x.v, m, x.date), 0)), unknown: L.some(x => x.unknown), items: L }); });
  if (C.ent(S, P).regime === 'reel' && ![...dueNow, ...tax].some(x => x.src === 'Impôt')) parts.push({ k: 'vat', name: 'TVA et impôts', kind: 'ask', v: 0, unknown: true });
  const need = { parts, v: r2(parts.reduce((s, x) => s + x.v, 0)), unknown: parts.filter(x => x.unknown).map(x => x.name) };
  return { P, m, end, from, set, cash, side, held, owed, dueNow, later, inEnv, free, lines, off, need, income: income(S, P, ids), ids, every9, accounts: A, missing: all.filter(a => !a.openingDate && S.txs.some(x => x.accountId === a.id || x.toId === a.id)).map(a => a.name), foreign: S.accounts.filter(a => E.has(a.entity) && a.cur !== 'DZD' && !a.archived && a.openingDate && Math.abs(b[a.id]) > .009).map(a => ({ name: a.name, v: b[a.id], cur: a.cur })) };
}
// Ce qui entre dans un mois ordinaire : la médiane, jamais la moyenne qu'un gros mois gonfle
const DEPOT = /versement d.?esp|depot d.?esp|versement esp/;
function income(S, P, ids) {
  const m = mon(now(S)), L = S.txs.filter(x => x.type === 'in' && ids.has(x.accountId) && !x.past && !x.loanId && !isFinancing(x) && !/^(pli|plo)$/.test(x.cat) && (C.CAT[x.cat] || {}).dir !== 'out' && !DEPOT.test(C.norm(x.bank || x.label))), first = S.txs.filter(x => ids.has(x.accountId) && !x.past).reduce((a, x) => x.date < a ? x.date : a, '9'), months = [];
  for (let i = 6; i > 0; i--) { const q = nextMonth(m, -i); if (q < mon(first)) continue; const X = L.filter(x => mon(x.date) === q); months.push({ m: q, v: r2(X.reduce((s, x) => s + C.dzd(x), 0)), known: r2(X.filter(x => x.status !== 'inbox' && !/^w/.test(x.cat || 'w')).reduce((s, x) => s + C.dzd(x), 0)) }); }
  // Ce qui sort d'habitude, rangé ou pas : sert à dire qu'il manque des dépenses, jamais à remplir une ligne
  const mid = L => { const Z = [...L].sort((a, b) => a - b), k = Z.length; return k < 3 ? null : r2(k % 2 ? Z[(k - 1) / 2] : (Z[k / 2 - 1] + Z[k / 2]) / 2); }, outs = months.map(q => S.txs.filter(x => x.type === 'out' && ids.has(x.accountId) && !x.past && mon(x.date) === q.m).reduce((s, x) => s + C.dzd(x), 0));
  const V = months.map(x => x.v).sort((a, b) => a - b), n = V.length, tot = V.reduce((s, x) => s + x, 0), set = (S.settings || {})['env~' + P] || {};
  const med = n < 3 ? null : r2(n % 2 ? V[(n - 1) / 2] : (V[n / 2 - 1] + V[n / 2]) / 2); return { months, med, out: mid(outs), known: tot ? months.reduce((s, x) => s + x.known, 0) / tot : 1, v: set.low > 0 ? set.low : med, mine: set.low > 0, now: r2(L.filter(x => mon(x.date) === m).reduce((s, x) => s + C.dzd(x), 0)) };
}
// Où mettre l'argent libre : dans l'ordre, jusqu'à ce qu'il n'y en ait plus. Il confirme toujours.
export function propose(B, sum = Math.max(0, B.free)) { let left = pos(sum); const rank = l => (l.kind === 'plan' && l.now ? 0 : l.kind === 'month' ? 1 : 2), R = {}; [...B.lines].filter(l => l.want > 0 && !l.unknown).sort((a, b) => rank(a) - rank(b) || (a.due || '9').localeCompare(b.due || '9') || a.pos - b.pos).forEach(l => { const v = Math.min(left, l.want); if (v > .009) { R[l.k] = r2(v); left = r2(left - v); } }); return R; }
export const allOver = B => B.lines.filter(l => l.short).sort((a, b) => b.over - a.over);
// Le mois à clore : celui d'avant tant qu'il ne l'a pas fait, ou celui-ci à partir du 28
export function monthDue(S, B) { if (!B.set.done) return null; const p = nextMonth(B.m, -1), c = B.set.closed || ''; if (mon(B.from) <= p && c < p) return p; return +now(S).slice(8) >= 28 && c < B.m ? B.m : null; }
export function envFacts(S, B, m) {
  const X = S.txs.filter(x => mon(x.date) === m && !x.past && (B.ids.has(x.accountId) || B.ids.has(x.toId))); let inn = 0, out = 0; X.forEach(x => { const v = C.dzd(x), a = B.ids.has(x.accountId), z = B.ids.has(x.toId); if (x.type === 'transfer') { if (a && !z) out += v; if (z && !a) inn += v; } else if (x.type === 'in') inn += v; else out += v; });
  const at = l => l.hist.find(h => h.m === m) || { carry: 0, placed: 0, spent: 0, rest: 0 }, left = B.lines.filter(l => l.kind === 'month').map(l => ({ l, v: m === B.m ? pos(l.rest) : Math.min(pos(l.rest), pos(at(l).rest)) })).filter(x => x.v > .5), over = B.lines.filter(l => l.kind === 'month' && l.env && l.amount > 0).map(l => { const h = at(l); return { l, v: pos(h.spent - Math.max(h.carry, l.amount)), spent: h.spent, to: Math.ceil(h.spent / 1000) * 1000 }; }).filter(x => x.v > .5);
  return { m, in: r2(inn), out: r2(out), aside: r2(B.lines.filter(l => l.kind === 'later').reduce((s, l) => s + at(l).placed, 0)), left, over, inbox: X.filter(x => x.status === 'inbox').length };
}
// Les dépenses du budget, posées dans l'avenir. Une charge déjà prévue ailleurs n'est pas comptée deux fois.
export function envEvents(S, to) {
  const out = []; for (const P of pockets(S)) { if (!((S.settings || {})['env~' + P] || {}).done && !(S.envs || []).some(e => e.entity === P)) continue; const B = budget(S, P); B.lines.filter(l => l.env).forEach(l => { const o = { label: l.name, entity: P, sure: 'likely', src: 'Budget', env: l.env, cat: l.cats[0] || '' };
    if (l.kind === 'month') { if (l.unknown) { if (B.end <= to) out.push({ ...o, id: `e~${l.k}~${B.m}`, date: B.end, v: 0, unknown: true }); return; } for (let q = B.m, n = 0; monthEnd(q) <= to && n < 60; q = nextMonth(q), n++) { const v = q === B.m ? pos(Math.max(l.amount, l.carry + l.placed) - l.spent) : l.amount; if (v > 1) out.push({ ...o, id: `e~${l.k}~${q}`, date: monthEnd(q), v: -v }); } return; }
    if (!l.due) return; for (let d = l.due, n = 0; d <= to && n < 60; d = l.env.every ? C.addMonths(l.due, l.env.every * n) : '9') { n++; const paid = mon(d) === B.m ? l.spent : 0, v = pos(l.amount - paid); if (l.unknown || v > 1) out.push({ ...o, id: `e~${l.k}~${d}`, date: d < now(S) ? now(S) : d, v: l.unknown ? 0 : -v, unknown: !!l.unknown }); } }); } return out;
}
// Un mois ordinaire d'entrées, moins ce qui est déjà reçu. Une estimation pour lui : jamais dans un document, jamais un chiffre d'affaires.
export function habits(S, to) {
  const out = []; for (const P of pockets(S)) { const B = budget(S, P), inc = B.set.done && B.income.v || 0; if (!(inc > 0)) continue; const ents = [...own(S, P)];
    for (let q = B.m, n = 0; monthEnd(q) <= to && n < 60; q = nextMonth(q), n++) { const v = q === B.m ? pos(inc - B.income.now) : inc; if (v > 1) out.push({ id: `h~${P}~${q}`, date: monthEnd(q), due: monthEnd(q), label: B.income.mine ? 'Entrées d’un mois faible' : 'Entrées d’un mois ordinaire', v, entity: P, sure: 'sure', src: 'Habitude', est: true, usual: true, ents }); } } return out;
}
// Ton argent mois par mois : le même calcul que « Jour par jour » et que l'accueil, seulement regroupé
export function path(S, P, n = 12) {
  const B = budget(S, P), O = outlook(S, C.ent(S, P).regime === 'perso' ? 'me' : P, monthEnd(nextMonth(B.m, n - 1)), 'safe'), rows = []; let bal = O.start;
  for (let i = 0; i < n; i++) { const q = nextMonth(B.m, i), X = O.items.filter(x => mon(x.date) === q), out = r2(X.reduce((s, x) => s - Math.min(0, x.v), 0)), inn = r2(X.reduce((s, x) => s + Math.max(0, x.v), 0)); bal = r2(bal + inn - out); rows.push({ m: q, in: inn, out, bal, items: X }); }
  return { rows, start: O.start, first: rows.find(r => r.bal < -.5) || null, low: rows.reduce((a, r) => r.bal < a.bal ? r : a, rows[0]), blind: B.income.v == null };
}
// Trois leviers chiffrés au plus, à partir de ses propres lignes. Rien n'est enregistré.
export function levers(B) {
  const miss = B.income.v == null ? 0 : pos(B.need.v - B.income.v), L = []; if (!(miss > 0)) return { miss, L };
  const z = B.lines.filter(l => l.kind === 'later' && l.env && l.due && l.goal > 0).map(l => { const d = C.addMonths(l.due, 3); return { l, d, save: r2(l.goal - perMonth(l.amount - l.carry, B.m, d)) }; }).filter(x => x.save > 0).sort((a, b) => b.save - a.save)[0]; if (z) L.push({ k: 'due', ...z });
  const y = B.lines.filter(l => l.kind === 'month' && l.env && l.amount >= 2000).sort((a, b) => b.amount - a.amount)[0]; if (y) { const v = Math.floor(y.amount * .9 / 100) * 100; L.push({ k: 'less', l: y, v, save: r2(y.amount - v) }); }
  return { miss, L };
}
/* ---- Entre les poches : on lit ce qui est déjà dans les comptes, on ne crée jamais une deuxième dette ---- */
export const between = S => alive(S).filter(e => e.regime === 'reel').map(e => ({ e, v: C.associate(S, e.id) })).filter(x => Math.abs(x.v) > 1);
// Personnes avec de l'argent dans les deux sens, pas encore expliqué : une question, jamais une dette
export function twoWay(S) {
  const G = {}, me = new Set(alive(S).filter(e => e.regime === 'perso').map(e => e.id)), t0 = C.addDays(now(S), -365), ack = new Set((S.acks || []).map(a => a.sig)); S.txs.forEach(x => { if (x.past || x.part || x.type === 'transfer' || !me.has(x.entity) || x.lendId || !(x.status === 'inbox' || /^pl[oi]$/.test(x.cat))) return; const k = x.num || C.norm(x.party); if (!k) return; const g = G[k] = G[k] || { k, name: x.party, out: 0, in: 0, ops: [], open: [] }; g[x.type] = r2(g[x.type] + C.dzd(x)); g.ops.push(x.id); if (x.status === 'inbox') { g.open.push(x.id); if (x.date >= t0) g.fresh = true; } });
  const L = Object.values(G).map(g => ({ ...g, sig: 'deuxsens~' + g.k, left: r2(g.out - g.in) })), loans = L.map(g => { const Z = S.txs.filter(x => g.ops.includes(x.id) && /^pl[oi]$/.test(x.cat)), v = r2(Z.reduce((s, x) => s + (x.type === 'out' ? 1 : -1) * C.dzd(x), 0)); return { ...g, out: r2(Z.filter(x => x.type === 'out').reduce((s, x) => s + C.dzd(x), 0)), in: r2(Z.filter(x => x.type === 'in').reduce((s, x) => s + C.dzd(x), 0)), left: v }; }).filter(g => Math.abs(g.left) > 1);
  return { ask: L.filter(g => g.fresh && g.out > 0 && g.in > 0 && !ack.has(g.sig)).sort((a, b) => b.out + b.in - a.out - a.in), loans };
}
// Après une dépense : ce qui reste là où elle est rangée
export function sayAfter(S, op) {
  const a = C.accById(S, op.accountId); if (!a || op.type === 'transfer') return null; const P = pockets(S).find(p => p === a.entity); if (!P) return null; const B = budget(S, P); if (!B.set.done) return null;
  const l = B.lines.find(x => x.ops.includes(op.part || op.id)); if (!l || op.type !== 'out') return null; return { P, l, bad: l.short, text: l.short ? `${l.name} : ${fmt(l.over)} de trop.` : l.kind === 'plan' && l.settled ? `${l.name} : payé.` : l.rest > 0 ? `${l.name} : reste ${fmt(l.rest)}.` : l.want > 0 ? `${l.name} : reste ${fmt(l.want)} à placer.` : `${l.name} : c’est fini pour ce mois.` };
}
const fmt = v => Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0') + '\u00a0DA';
