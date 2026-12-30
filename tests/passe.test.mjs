import * as C from '../lib/core.js'; import * as P from '../lib/past.js'; import assert from 'node:assert';
const S = { now: new Date(2027, 0, 4), cfg: { entities: [{ id: 'co', name: 'Société', regime: 'reel' }, { id: 'me', name: 'Privé', regime: 'perso' }], rules: {} }, settings: {}, accounts: [{ id: 'bq', name: 'Banque', type: 'bank', cur: 'DZD', entity: 'co', opening: 500000, openingDate: '2026-12-31', origin: [{ acc: '164', v: 500000 }] }, { id: 'ccp', name: 'CCP', type: 'ccp', cur: 'DZD', entity: 'me', opening: 120000, openingDate: '2026-12-31' }], txs: [], invoices: [], lends: [], loans: [], ods: [], closings: [], tasks: [], obligations: [], plans: [], nodes: [], budgets: [], goals: [], journal: [], locks: {} };
const op = (id, accountId, amount, date) => S.txs.push({ id, type: 'out', date, amount, rate: 1, accountId, entity: 'co', cat: 'c613', label: 'Loyer ' + P.ofMonth(date.slice(0, 7)), party: '', past: true, splits: [], status: 'ok', mode: 'transfer' }), due = (id, party, amount, date, x = {}) => S.invoices.push({ id, kind: 'purchase', past: true, no: 'Ancien ' + id, date, due: '', entity: 'co', cat: 'c613', party, pay: 'transfer', lines: [{ d: 'Loyer ' + P.ofMonth(date.slice(0, 7)), q: 1, p: amount, t: 0 }], ...x });
op('a', 'bq', 100000, '2026-10-31'); op('b', 'ccp', 100000, '2026-11-30'); due('c', 'Omar', 100000, '2026-12-31'); due('d', 'Omar', 0, '2026-09-30', { unknown: true });
const g = (k, w) => P.whoOwes(S).find(x => x.pocket === k && x.who === w), b = C.balances(S);
assert.equal(b.bq, 500000); assert.equal(b.ccp, 120000); assert.equal(g('co', 'Toi').amount, 100000); assert.equal(g('co', 'Omar').amount, 100000); assert.equal(g('co', 'Omar').unknown, 1); assert.equal(P.oldLoan(S, 'co'), 500000); assert.equal(P.noOrigin(S, 'co'), 0); assert.equal(P.gapOf(S, 'co'), 100000);
C.ledger(S, 'co').forEach(e => assert(Math.abs(e.lines.reduce((s, l) => s + l.d - l.c, 0)) < .01, e.label));
assert.deepEqual(P.noted(S, { label: 'Loyer', cat: 'c613', entity: 'co' }), { '2026-10': 'paid', '2026-11': 'paid', '2026-12': 'open', '2026-09': 'open' });
const L = P.spread(g('co', 'Omar').items, 130000); assert.equal(L.L.length, 1); assert.equal(L.left, 30000); assert.equal(P.lastDay('2027-01', '2027-01-04'), '2027-01-04'); assert.match(P.phrase(S, g('co', 'Toi')), /^Société te doit/);
// Le bilan d'avant n'invente ni banque ni emprunt
const m = C.sums(C.ledger(S, 'co', '2026-11-30'), 2026); assert.equal((m['51' + 2] || { f: 0 }).f, 0); assert(!m['164']);
S.settings.past = { origin: { co: { 11: 60000, 164: 40000 } } }; assert.equal(P.gapOf(S, 'co'), 0); assert.equal(P.oldLoan(S, 'co'), 540000);
// Salaires : par personne
due('s1', 'Amine', 35000, '2026-10-31', { cat: 'c631', lines: [{ d: 'Salaires d’octobre 2026', q: 1, p: 35000, t: 0 }] }); assert.equal(Object.keys(P.noted(S, { label: 'Salaires', cat: 'c631', entity: 'co', person: 'Karim' })).length, 0); assert.equal(Object.keys(P.noted(S, { label: 'Salaires', cat: 'c631', entity: 'co', person: 'amine' })).length, 1);
assert.equal(P.nameKey('Mr. Ahmed'), P.nameKey('mr  ahmed'));
console.log('PASSÉ OK');
