// Construit ce que chaque personne a le droit de voir. Tout filtre d'accès est ici, jamais à l'écran.
import { q } from './db.js';
import * as C from '../lib/core.js';
import { family, share } from '../lib/projects.js';
// En parallèle hors transaction, l'une après l'autre sur une connexion de transaction
async function many(L, run) { if (run === q) return Promise.all(L.map(t => q('select * from ' + t))); const R = []; for (const t of L) R.push(await run('select * from ' + t)); return R; }
export async function loadAll(run = q) {
  const [set, ents, nodes, accs, cats, inv, plans, ops, spl, bud, obl, tax, clo, man, jou, loc, loa, rec, chk] = await many(['settings', 'entities order by pos, name', 'nodes order by pos, created_at', 'accounts order by pos, name', 'categories order by pos', 'invoices order by date desc', 'plans order by start', 'ops order by date desc, created_at desc', 'splits', 'budgets order by pos, id', 'obligations order by pos, title', 'tax_marks', 'closings', 'manual_entries order by date', 'journal order by entity_id, seq', 'locks', 'loans order by created_at desc', 'recons order by date desc, created_at desc', 'checks'], run);
  const st = Object.fromEntries(set.map(s => [s.key, s.value])), by = {}; spl.forEach(s => (by[s.op_id] = by[s.op_id] || []).push({ n: s.node_id, pct: s.pct }));
  const map = o => ({ id: o.id, type: o.type, date: o.date, amount: o.amount, rate: o.rate, accountId: o.account_id, toId: o.to_id || '', toAmount: o.to_amount ?? undefined, entity: o.entity_id, cat: o.category_id || '', label: o.label, party: o.party, units: o.units, tvaRate: o.tva_rate, bill: o.bill, mode: o.mode, invoiceId: o.invoice_id || '', file: o.file_id || '', status: o.status, fields: o.fields, loanId: o.loan_id || '', wht: o.wht, by: o.created_by, at: o.created_at, splits: by[o.id] || [] });
  const all = ops.map(map);
  const S = { cfg: { entities: ents.map(e => ({ ...e.data, id: e.id, name: e.name, regime: e.regime, archived: e.archived })), rules: st.rules || {}, startYear: st.startYear || 2024, taxFrom: st.taxFrom }, settings: st,
    nodes: nodes.map(n => ({ ...n.data, id: n.id, parent: n.parent_id || '', entity: n.entity_id, kind: n.kind, name: n.name, status: n.status, color: n.color, archived: n.archived })),
    accounts: accs.map(a => ({ id: a.id, name: a.name, type: a.type, cur: a.cur, entity: a.entity_id, opening: a.opening, openingDate: a.opening_date || '', openingRate: a.opening_rate, gl: a.gl, alias: a.alias, shared: a.shared, archived: a.archived })),
    cats: cats.map(c => ({ id: c.id, acc: c.acc, label: c.label, dir: c.dir, group: c.grp, kw: c.kw, archived: c.archived })),
    txs: all.filter(o => o.status === 'ok' || o.status === 'inbox'), waiting: all.filter(o => o.status === 'pending' || o.status === 'rejected'),
    invoices: inv.map(v => ({ ...v.data, id: v.id, kind: v.kind, no: v.no, date: v.date, due: v.due || '', entity: v.entity_id, node: v.node_id || '', cat: v.category_id || '', party: v.party })),
    plans: plans.map(p => ({ id: p.id, label: p.label, dir: p.dir, amount: p.amount, freq: p.freq, start: p.start, end: p.until || '', doneUntil: p.done_until || '', accountId: p.account_id || '', entity: p.entity_id, cat: p.category_id || '', splits: p.splits, active: p.active })),
    budgets: bud.map(b => ({ id: b.id, node: b.node_id || '', entity: b.entity_id || '', cat: b.category_id || '', label: b.label, dir: b.dir, period: b.period, amount: b.amount })),
    obligations: obl.map(o => ({ id: o.id, entity: o.entity_id || '', kind: o.kind, grp: o.grp, title: o.title, status: o.status, due: o.due || '', amount: o.amount, who: o.who, note: o.note, every: o.every, file: o.file_id || '', doneAt: o.done_at || '' })),
    tasks: tax.map(t => ({ id: t.key, done: t.done, date: t.due || '', doneAt: t.done_at || '', paid: t.amount_paid, file: t.file_id || '' })), closings: clo.map(c => ({ ...c, entity: c.entity_id })), ods: man.map(m => ({ id: m.id, entity: m.entity_id, date: m.date, label: m.label, lines: m.lines })),
    loans: loa.map(l => ({ id: l.id, from: l.from_entity || '', to: l.to_entity, lender: l.lender, amount: l.amount, rate: l.rate, months: l.months, freq: l.freq, start: l.start, purpose: l.purpose, link: l.capital_link, papers: l.papers, note: l.note })), recons: rec.map(r => ({ id: r.id, account: r.account_id, date: r.date, real: r.real, book: r.book })), checks: chk.map(c => ({ id: c.id, entity: c.entity_id, period: c.period, item: c.item, done: c.done, note: c.note, file: c.file_id || '' })),
    journal: jou.map(j => ({ id: j.id, seq: j.seq, entity: j.entity_id, date: j.date, jr: j.jr, ref: j.ref, label: j.label, lines: j.lines, src: j.src, hash: j.hash, at: j.validated_at })), locks: Object.fromEntries(loc.map(l => [l.entity_id, l.through])) };
  C.setCats(S.cats); const cn = id => (C.CAT[id] || {}).label; S.budgets.forEach(b => { const n = S.nodes.find(x => x.id === b.node), e = S.cfg.entities.find(x => x.id === b.entity); b.name = b.label || [cn(b.cat), n && n.name, e && !n && e.name].filter(Boolean).join(', ') || (b.dir === 'in' ? 'Toutes les entrées' : 'Toutes les dépenses'); });
  return S;
}
export async function stateFor(user) {
  const S = await loadAll(); S.me = user;
  const people = await q('select u.id, u.name, u.email, u.role, u.active, coalesce(array_agg(a.node_id) filter (where a.node_id is not null), \'{}\') nodes from users u left join node_access a on a.user_id = u.id group by u.id order by u.created_at');
  if (user.role === 'owner') { S.users = people; return S; }
  S.users = people.map(p => ({ id: p.id, name: p.name }));
  if (user.role === 'accountant') return forAccountant(S);
  return forManager(S, people.find(p => p.id === user.id).nodes);
}
export function forAccountant(S) {
  const pub = new Set(S.cfg.entities.filter(e => e.regime !== 'perso').map(e => e.id)), pa = new Set(S.accounts.filter(a => pub.has(a.entity)).map(a => a.id)), ok = e => pub.has(e);
  const seen = o => ok(o.entity) || pa.has(o.accountId) || pa.has(o.toId), mask = o => ok(o.entity) || o.type === 'transfer' ? { ...o, splits: o.splits.filter(s => ok((S.nodes.find(n => n.id === s.n) || {}).entity)) } : { ...o, label: 'Dépense privée', party: '', cat: '', file: '', fields: {}, splits: [], units: null };
  const priv = S.cfg.entities.filter(e => !ok(e.id)).map(e => e.id);
  return { ...S, cfg: { ...S.cfg, entities: S.cfg.entities.filter(e => ok(e.id)).concat(priv.map(id => ({ id, name: 'Privé', regime: 'perso', hidden: true }))) }, settings: { rules: S.settings.rules, fields: S.settings.fields, templates: [] }, nodes: S.nodes.filter(n => ok(n.entity)),
    accounts: S.accounts.map(a => ok(a.entity) ? a : { id: a.id, name: 'Compte de l’associé', type: a.type, cur: a.cur, entity: a.entity, opening: 0, openingDate: '', gl: '', alias: '', hidden: true }), txs: S.txs.filter(seen).map(mask), waiting: S.waiting.filter(o => ok(o.entity)).map(mask), invoices: S.invoices.filter(v => ok(v.entity)), plans: S.plans.filter(p => ok(p.entity)),
    budgets: S.budgets.filter(b => b.entity ? ok(b.entity) : b.node && ok((S.nodes.find(n => n.id === b.node) || {}).entity)), loans: S.loans.filter(l => ok(l.to) || ok(l.from)), recons: S.recons.filter(r => pa.has(r.account)), checks: S.checks.filter(c => ok(c.entity)), obligations: S.obligations.filter(o => ok(o.entity)), tasks: S.tasks.filter(t => ok(t.id.split('~')[0])) };
}
export function forManager(S, ids) {
  const F = new Set(ids.flatMap(i => [...family(S, i)])), nodes = S.nodes.filter(n => F.has(n.id)).map(n => F.has(n.parent) ? n : { ...n, parent: '' }), E = new Set(nodes.map(n => n.entity));
  const cut = o => { const k = share(o, F), sp = o.splits.filter(s => F.has(s.n)); return { ...o, amount: C.r2(o.amount * k), partial: k < 0.9999, splits: sp.map(s => ({ n: s.n, pct: s.pct / k })), invoiceId: '', accountId: S.accounts.find(a => a.id === o.accountId)?.shared ? o.accountId : '' }; }, see = o => o.type !== 'transfer' && share(o, F) > 0;
  return { me: S.me, users: S.users, cfg: { entities: S.cfg.entities.filter(e => E.has(e.id)).map(e => ({ id: e.id, name: e.name, regime: e.regime })), rules: { fx: (S.cfg.rules || {}).fx, million: (S.cfg.rules || {}).million }, startYear: S.cfg.startYear }, settings: { fields: S.settings.fields, approval: S.settings.approval, templates: [] }, nodes, accounts: S.accounts.filter(a => a.shared && !a.archived).map(a => ({ id: a.id, name: a.name, type: a.type, cur: a.cur, entity: a.entity, opening: 0, alias: a.alias })), cats: S.cats.filter(c => c.group !== 'Personnel (privé)'), txs: S.txs.filter(see).map(cut), waiting: S.waiting.filter(o => see(o)).map(cut), budgets: S.budgets.filter(b => F.has(b.node)), invoices: [], plans: [], loans: [], recons: [], checks: [], obligations: [], tasks: [], closings: [], ods: [], journal: [], locks: S.locks };
}
