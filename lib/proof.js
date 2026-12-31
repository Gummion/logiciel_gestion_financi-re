// Preuves : ce qui est prouvé, expliqué ou sans rien, et quelle pièce va avec quel mouvement. Le même calcul partout.
import * as C from './core.js';
const r2 = C.r2, norm = s => C.norm(String(s || '')).replace(/[^a-z0-9]/g, '');
export const KINDS = { cheque: 'Chèque', recu: 'Reçu ou ticket', facture: 'Facture', bon: 'Bordereau ou bon', releve: 'Relevé', impot: 'Impôt ou cotisation', contrat: 'Contrat', societe: 'Papier de la société', voyage: 'Voyage', autre: 'Autre' };
export const LEVEL = { yes: 'Prouvé', part: 'Prouvé en partie', said: 'Expliqué, sans papier', todo: 'À expliquer', no: 'Sans preuve' };
export const wholeOf = (S, id) => { const k = String(id).replace(/~\d+$/, ''); return (S.split || []).find(t => t.id === k) || S.txs.find(t => t.id === id) || S.txs.find(t => t.id === k); };
export const partsOf = (S, t) => S.txs.filter(x => (x.part || x.id) === t.id);
// Un papier joint par quelqu'un vaut pour le tout ; une pièce de la boîte vaut pour le montant confirmé
export function proof(S, t) { // un papier sans prix explique, il ne prouve pas
 
  const P = partsOf(S, t), open = r2(P.filter(x => x.status === 'inbox').reduce((s, x) => s + x.amount, 0)), v = t.amount, bank = t.ticks.length > 0 && (t.type === 'transfer' || (P.length === 1 && t.cat === 'c627'));
  const got = t.own || bank ? v : Math.min(v, t.proved || 0), said = r2(Math.max(0, v - open));
  const level = got >= v - 1 ? 'yes' : got > 0 ? 'part' : t.noproof ? 'no' : !open || ((t.papers > 0 || t.note) && open >= v && !isCash(t)) ? 'said' : 'todo';
  return { level, got, open: Math.min(open, v), said, bank, invoice: !!(t.invoiceId && ((S.invoices.find(x => x.id === t.invoiceId) || {}).files || []).length) };
}
// Retrait d'espèces : l'argent est sorti de la banque, mais on ne sait pas encore à quoi il a servi
export const isCash = t => t.type === 'out' && /^retrait d.esp/i.test(t.bank || t.label || '');
export function cashOut(S, entity) { const L = C.whole(S).filter(t => !t.past && isCash(t) && (C.accById(S, t.accountId) || {}).entity === entity && t.type === 'out').map(t => ({ t, ...proof(S, t) })).sort((a, b) => a.t.date < b.t.date ? -1 : 1); return { L, total: r2(L.reduce((s, x) => s + x.t.amount, 0)), open: r2(L.reduce((s, x) => s + x.open, 0)) }; }
/* ---- Quelle pièce avec quel mouvement ? Rien n'est confirmé ici. ---- */
export function match(S, p) {
  const L = (S.links || []).filter(l => l.piece === p.id), no = new Set(L.filter(l => l.state !== 'maybe').map(l => l.op)), out = L.filter(l => l.state === 'maybe').map(l => ({ op: wholeOf(S, l.op), why: l.why ? [l.why] : [], miss: [], strong: 0, amount: l.amount })).filter(x => x.op && (x.op.proved || 0) < x.op.amount - 1);
  if (p.state === 'keep' || L.some(l => l.state === 'yes')) return out;
  const ref = norm(p.ref); C.whole(S).forEach(t => { if (t.past || no.has(t.id) || out.some(x => x.op.id === t.id) || (t.proved || 0) >= t.amount - 1) return; const a = C.accById(S, t.accountId) || {}, same = p.amount > 0 && (p.cur || 'DZD') === (a.cur || 'DZD') && Math.abs(t.amount - p.amount) < 1, gap = p.date ? Math.abs(C.days(p.date, t.date)) : 999, num = ref.length > 4 && !/^frais/i.test(t.bank || t.label) && norm(t.label + ' ' + (t.bank || '')).includes(ref); if (!num && !(same && gap <= 12)) return; const why = [], miss = []; (same ? why : miss).push('Même montant'); if (num) why.push('Même numéro'); (gap === 0 ? why : miss).push(gap === 0 ? 'Même date' : gap < 999 ? `${gap} jour${gap > 1 ? 's' : ''} d’écart` : 'Date inconnue'); out.push({ op: t, why, miss, strong: (num ? 4 : 0) + (same ? 2 : 0) + (gap === 0 ? 1 : 0), amount: p.amount > 0 && (p.cur || 'DZD') === (a.cur || 'DZD') ? Math.min(r2(t.amount - (t.proved || 0)), p.amount) : 0 }); });
  return out.sort((a, b) => b.strong - a.strong).slice(0, 3);
}
export const candidates = (S, t) => (S.pieces || []).map(p => ({ p, m: match(S, p).find(x => x.op.id === t.id) })).filter(x => x.m).sort((a, b) => b.m.strong - a.m.strong);
export function box(S) {
  const yes = new Set((S.links || []).filter(l => l.state === 'yes').map(l => l.piece)), R = { ask: [], alone: [], done: [], keep: [] };
  (S.pieces || []).forEach(p => { if (p.state === 'keep') return R.keep.push({ p }); if (yes.has(p.id)) return R.done.push({ p, ops: S.links.filter(l => l.piece === p.id && l.state === 'yes').map(l => ({ l, op: wholeOf(S, l.op) })).filter(x => x.op) }); const m = match(S, p); (m.length ? R.ask : R.alone).push({ p, m }); }); return R;
}
/* ---- À ranger : par paquets de même nature, et par personne quand le numéro revient ---- */
const NAT0 = [['cash', 'Retraits d’espèces', isCash], ['net', 'Paiements en ligne, à retrouver', t => /^Paiement d/i.test(t.label)], ['chq', 'Chèques', t => /^Ch.que/i.test(t.label)], ['card', 'Carte Poste, petits montants', t => /^Carte Poste/i.test(t.label) && t.amount <= 2020], ['card2', 'Carte Poste, gros montants', t => /^Carte Poste/i.test(t.label)], ['vbig', 'Gros virements envoyés, 10 000 DA et plus', t => t.type === 'out' && t.amount >= 10000 && /^Virement/i.test(t.label)], ['vout', 'Petits virements envoyés', t => t.type === 'out' && /^Virement/i.test(t.label)], ['vin', 'Virements reçus', t => t.type === 'in' && /^(Virement|Argent re)/i.test(t.label)]];
const NAT = NAT0.map(([k, l, f]) => [k, l, t => f(t.bank ? { ...t, label: t.bank } : t)]);
export function groups(S) {
  const W = C.whole(S).filter(t => !t.noproof && partsOf(S, t).some(x => x.status === 'inbox')), G = {}, byNum = {}; W.forEach(t => { const n = t.num || (/^CCP \d+$/.test(t.party) ? t.party : ''); if (n) (byNum[n + t.type] = byNum[n + t.type] || []).push(t); });
  W.forEach(t => { const e = (C.accById(S, t.accountId) || {}).entity || t.entity, n = t.num || (/^CCP \d+$/.test(t.party) ? t.party : ''), rep = n && byNum[n + t.type].length > 1, nat = NAT.find(x => x[2](t)) || ['x' + t.type, t.type === 'in' ? 'Autres entrées' : 'Autres dépenses'], k = [e, rep ? n + t.type : nat[0] + t.type].join('|'); (G[k] = G[k] || { k, entity: e, num: rep ? n : '', type: t.type, title: rep ? (t.type === 'in' ? 'Reçu de ' : 'Envoyé à ') + t.party : nat[1], L: [] }).L.push(t); });
  return Object.values(G).map(g => ({ ...g, L: g.L.sort((a, b) => b.amount - a.amount), sum: r2(g.L.reduce((s, t) => s + C.dzd(t), 0)) })).sort((a, b) => b.sum - a.sum);
}
export function progress(S, entity, dir) { const L = C.whole(S).filter(t => !t.past && t.type === dir && (!entity || (C.accById(S, t.accountId) || {}).entity === entity)), P = L.map(t => ({ t, v: C.dzd(t), p: proof(S, t) })), s = f => r2(P.reduce((q, x) => q + f(x), 0)), k = x => x.v / x.t.amount; return { n: L.length, total: s(x => x.v), yes: s(x => x.p.got * k(x)), said: s(x => Math.max(0, x.v - x.p.got * k(x) - Math.min(x.p.open * k(x), x.v - x.p.got * k(x)))), open: s(x => Math.min(x.p.open * k(x), x.v - x.p.got * k(x))), left: P.filter(x => x.p.open > 0 && !x.t.noproof).length }; }
/* ---- Lecture d'un texte de scan : montants, dates, numéros. Une aide, jamais une vérité. ---- */
export function readText(s) {
  const T = String(s || '').replace(/\u00a0/g, ' '), M = [...T.matchAll(/(?<![\d/.,-])(\d{1,3}(?:[ .]\d{3})+|\d{3,9})(?:[.,](\d{2}))?(?![\d/])/g)].map(m => ({ v: r2(+(m[1].replace(/[ .]/g, '') + '.' + (m[2] || '00'))), c: !!m[2] })).filter(x => x.v >= 100 && x.v < 1e9), D = [...T.matchAll(/\b(0?[1-9]|[12]\d|3[01])[/.-](0?[1-9]|1[0-2])[/.-](20\d\d)\b/g)].map(m => `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`).filter(d => C.iso(C.D(d)) === d);
  return { amounts: [...new Set(M.sort((a, b) => b.c - a.c).map(x => x.v))].slice(0, 60), dates: [...new Set(D)].slice(0, 12), refs: [...new Set([...T.matchAll(/\b\d{6,12}\b/g)].map(m => m[0]))].slice(0, 30) };
}
export function guess(S, s) { const R = readText(s); let best = null; C.whole(S).forEach(t => { if (t.past || t.type === 'transfer') return; const a = R.amounts.includes(t.amount), d = R.dates.some(x => Math.abs(C.days(x, t.date)) <= 7), n = R.refs.some(x => norm(t.label).includes(x)), q = (n ? 4 : 0) + (a ? 2 : 0) + (d ? 1 : 0); if ((n || (a && d)) && (!best || q > best.q)) best = { q, t, a }; }); const t = best && best.t; return { amount: best && best.a ? t.amount : null, date: t ? R.dates.sort((x, y) => Math.abs(C.days(x, t.date)) - Math.abs(C.days(y, t.date)))[0] || '' : R.dates.length === 1 ? R.dates[0] : '', ref: t ? R.refs.find(x => norm(t.label).includes(x)) || '' : '' }; }
/* ---- Livreur : vendu, livraison, retours, versé ---- */
export const carrier = v => { const sold = r2(+v.sold || 0), fee = r2(+v.fee || 0), back = r2(+v.back || 0); return { net: r2(sold - fee - back), sold, fee, back }; };

/* ---- Suivi des retraits, un par un ---- */
// Au CCP, la Poste écrit la même chose pour un retrait et un paiement par carte : à partir de 2 000 DA, c'est sans doute un retrait
export const maybeCash = t => isCash(t) || (t.type === 'out' && t.amount >= 2000 && /^Carte Poste/i.test(t.bank || t.label || ''));
export function withdrawals(S, entity, order) {
  const now9 = C.iso(S.now || new Date()), co = C.ent(S, entity).regime !== 'perso', L = C.whole(S).filter(t => !t.past && (co ? isCash(t) : maybeCash(t)) && (C.accById(S, t.accountId) || {}).entity === entity).map(t => { const p = proof(S, t); return { t, ...p, state: p.open < .01 ? 'done' : t.noproof ? 'lost' : t.later > now9 ? 'later' : 'todo', due: !!t.later && t.later <= now9 }; });
  const by = order === 'date' ? (a, b) => (a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : 0) : (a, b) => b.due - a.due || b.t.amount - a.t.amount || (a.t.date < b.t.date ? -1 : 1), sum = f => r2(L.filter(f).reduce((s, x) => s + x.open, 0));
  L.sort(by); return { L, total: r2(L.reduce((s, x) => s + x.t.amount, 0)), open: sum(() => 1), lost: sum(x => x.state === 'lost'), done: L.filter(x => x.state === 'done').length, todo: L.filter(x => x.state === 'todo'), next: L.find(x => x.state === 'todo') };
}
// Indices : ce qui s'est passé autour. Aucun ne prouve, aucun n'est appliqué.
export function clues(S, t) {
  const near = C.whole(S).filter(x => x.id !== t.id && !x.past && x.accountId === t.accountId && maybeCash(x) && Math.abs(C.days(t.date, x.date)) <= 3).sort((a, b) => a.date < b.date ? -1 : 1), used = new Set((S.links || []).filter(l => l.state === 'yes').map(l => l.piece)), out = [];
  (S.pieces || []).forEach(p => { if (!p.date || used.has(p.id) || /^(impot|societe|cheque|releve)$/.test(p.kind) || (p.kind === 'bon' && /Noest/i.test(p.party)) || /Déjà dans|Même papier/.test(p.note)) return; const g = C.days(t.date, p.date), trip = p.kind === 'voyage' || p.cur !== 'DZD'; if (g < -2 || g > (trip ? 21 : 10)) return; if (p.amount > 0 && p.cur === 'DZD' && p.amount > t.amount + 1) return; out.push({ k: p.id, p, g, force: g === 0 ? 'moyen' : 'faible', why: g === 0 ? 'Même jour' : g > 0 ? `${g} jour${g > 1 ? 's' : ''} après` : `${-g} jour${g < -1 ? 's' : ''} avant`, text: p.title }); });
  C.whole(S).forEach(x => { if (x.past || x.type !== 'in' || x.accountId === t.accountId || x.amount > t.amount || !/vers[ée]|esp.ces|d.p.t/i.test(x.bank || x.label)) return; const g = C.days(t.date, x.date); if (g < 0 || g > 10) return; out.push({ k: x.id, x, g, force: 'faible', why: g ? `${g} jour${g > 1 ? 's' : ''} après` : 'Même jour', text: `${x.label}, ${(C.accById(S, x.accountId) || {}).name}` }); });
  return { near, L: out.sort((a, b) => Math.abs(a.g) - Math.abs(b.g)).slice(0, 6) };
}
/* ---- Ce que l'outil a appris : même somme, même compte, même genre, période proche, rangés pareil au moins 5 fois ---- */
const kind9 = t => (t.bank || t.label || '').replace(/\d+/g, '').split(',')[0].split(' du ')[0].trim();
export function learned(S) {
  const W = C.whole(S).filter(t => !t.past && t.type !== 'transfer' && partsOf(S, t).length === 1), who = t => t.num || t.party || '', both = {}, G = {}; W.forEach(t => { const w = who(t); if (w) (both[w] = both[w] || new Set()).add(t.type); });
  W.filter(t => t.status === 'ok' && !t.lendId && !t.invoiceId).forEach(t => { const n = (t.splits[0] || {}).n || '', k = [t.type, t.accountId, t.amount].join('|'), g = (G[k] = G[k] || {}), z = [t.cat, t.entity, n].join('|'); (g[z] = g[z] || { cat: t.cat, entity: t.entity, node: n, L: [] }).L.push(t); });
  const R = {}; W.filter(t => t.status === 'inbox' && !t.noproof).forEach(t => { const g = Object.values(G[[t.type, t.accountId, t.amount].join('|')] || {}); if (g.length !== 1 || g[0].L.length < 5) return; const m = g[0]; if (!m.L.some(x => kind9(x) === kind9(t) && Math.abs(C.days(x.date, t.date)) <= 45)) return; const k = [m.cat, m.entity, m.node, t.type].join('|'), r = R[k] = R[k] || { k, cat: m.cat, entity: m.entity, node: m.node, type: t.type, sure: [], odd: [], n: 0 }; ((both[who(t)] || new Set()).size > 1 ? r.odd : r.sure).push(t); });
  Object.values(R).forEach(r => { r.n = W.filter(t => t.status === 'ok' && t.cat === r.cat && t.entity === r.entity && ((t.splits[0] || {}).n || '') === r.node).length; }); return Object.values(R);
}
// Ventes notées avant la date de début de l'activité : la date est fausse, ou ces ventes sont à régulariser
export const tooEarly = (S, e) => S.cfg.entities.filter(x => x.regime === 'ifu' && x.start && (!e || x.id === e)).map(x => { const L = S.txs.filter(t => t.entity === x.id && t.type === 'in' && !t.past && C.isSale(t.cat) && t.date < x.start); return { e: x, L, sum: r2(L.reduce((s, t) => s + C.dzd(t), 0)) }; }).filter(x => x.L.length);
// Ventes dont on ne sait pas encore qui les déclare, par projet
export const sold = (S, node) => { const m = S.settings['vendeur~' + node], n = S.nodes.find(x => x.id === node), L = S.txs.filter(t => (t.splits[0] || {}).n === node && t.type === 'in'); return m && n && L.length && !L.some(t => t.cat === 'pav') ? { node, entity: n.entity, L, sum: r2(L.reduce((s, t) => s + C.dzd(t), 0)) } : null; };
export function sellers(S) { const G = {}; S.txs.filter(t => t.cat === 'pav').forEach(t => { const n = (t.splits[0] || {}).n || ''; const g = G[n] = G[n] || { node: n, L: [], sum: 0 }; g.L.push(t); g.sum = r2(g.sum + C.dzd(t)); }); return Object.values(G); }
