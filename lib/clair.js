// « Mettre la société au clair » : l'argent reçu dont la nature n'est pas dite, et les questions au comptable
import * as C from './core.js';
import { partsOf, tooEarly, withdrawals, cashOut } from './proof.js';
const { r2 } = C, nf = v => Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0') , fr = d => d ? d.split('-').reverse().join('/') : '', sum = L => r2(L.reduce((s, t) => s + C.dzd(t), 0));

/* ---- L'argent reçu : que dit l'accord ? ---- */
// [clé, réponse, ce que ça change, à faire]. Rien ici ne touche aux comptes.
export const KINDS = [
  ['part', 'Il a pris une part de la société', 'Ce n’est pas un bénéfice. Ce n’est du capital qu’une fois la décision signée et le registre modifié. Avant, ça reste « à qualifier ».', ['Trouver l’accord signé', 'Vérifier que le registre du commerce montre le nouvel associé', 'Demander au comptable la décision à écrire']],
  ['pret', 'Je dois le rendre', 'C’est une dette, pas un bénéfice. Il faut prévoir de la rendre.', ['Trouver l’accord : combien, quand, avec ou sans intérêts', 'Prévoir les remboursements']],
  ['plus', 'Il pourra devenir associé plus tard', 'En attendant, c’est une somme à rendre ou à transformer en part. Pas un bénéfice.', ['Trouver l’accord : à quelle date, et pour quelle part', 'Demander au comptable où la noter en attendant']],
  ['aide', 'C’est un prix ou une aide', 'Ça peut compter comme un gain, parfois avec des conditions à respecter.', ['Trouver le règlement ou la lettre', 'Demander au comptable si c’est imposable']],
  ['pub', 'Il a payé une publicité ou un service', 'C’est une vente. Il faut une facture, et peut-être de la TVA. Si le service n’est pas encore rendu, c’est une avance.', ['Trouver le contrat', 'Demander au comptable la facture et la TVA']],
  ['idk', 'Je ne sais pas', 'C’est une bonne réponse. Tu peux envoyer la question à ton comptable.', ['Chercher un écrit : contrat, e-mail, message', 'Demander à celui qui a envoyé l’argent']]];
// Ce que chaque réponse permet de ranger. Une part, ou une part plus tard : rien avant la décision signée.
export const FIT = { part: [], plus: [], pret: ['k164'], aide: ['a75', 's74', 'k131'], pub: ['v706', 'v700', 'v701', 'v708', 'k419'] };
// Avertit quand le rangement dit autre chose que la réponse. gift : somme « à voir avec le comptable » ; sinon seul le capital est surveillé.
export const isCap = k => String((C.CAT[k] || {}).acc || '').startsWith('101');
export function clash(kind, cats, gift = true) {
  const name = k => (C.CAT[k] || {}).label || k, F = FIT[kind];
  if (cats.some(isCap)) return 'Ce n’est du capital qu’après une décision signée et le registre du commerce modifié. Avant, laisse la somme « à voir avec le comptable ».';
  const L = gift ? cats.filter(k => !/^[ko]467$/.test(k || '')) : [], x = L.find(k => !F || !F.includes(k)); if (x === undefined) return '';
  if (!x || /^w/.test(x)) return 'Cette somme attend déjà au bon endroit : « à voir avec le comptable ». Laisse-la là tant que tu n’es pas sûr.';
  if (!F) return 'On ne sait pas encore ce qu’est cet argent. Le noter comme un gain ou une dette change tes comptes. Dis-le d’abord dans « Mettre au clair », ou demande à ton comptable.';
  return `Tu as répondu « ${KIND[kind][1]} ». « ${name(x)} » dit autre chose. ${F.length ? 'Vérifie ton choix ou change ta réponse.' : 'Laisse la somme « à voir avec le comptable » en attendant.'}`;
}
// La même règle, avec le nom : l'argent arrivé sur le compte de l'un ne passe pas au nom d'un autre sans un oui clair
export function doubt(S, t, kind, lines, gift) {
  const home = (C.accById(S, t.accountId) || {}).entity, o = gift && lines.find(l => l.entity !== home);
  return clash(kind, lines.map(l => l.cat), gift) || (o ? `Cet argent est arrivé sur le compte de ${C.ent(S, home).name}. Le mettre au nom de ${C.ent(S, o.entity).regime === 'perso' ? 'toi' : C.ent(S, o.entity).name} écrit une dette entre les deux.` : '');
}
export const KIND = Object.fromEntries(KINDS.map(k => [k[0], k]));
export const money = (S, e) => C.whole(S).filter(t => !t.past && t.type === 'in' && t.status !== 'void' && (t.entity === e || partsOf(S, t).some(x => x.entity === e)) && (partsOf(S, t).some(x => /^[ko]467$/.test(x.cat)) || S.settings['apport~' + t.id])).sort((a, b) => b.amount - a.amount).map(t => {
  const a = S.settings['apport~' + t.id] || null, pieces = (S.links || []).filter(l => l.op === t.id && l.state === 'yes').map(l => (S.pieces || []).find(p => p.id === l.piece)).filter(Boolean), q = (S.asks || []).find(x => x.id === 'argent~' + t.id);
  return { t, a, contract: pieces.find(p => p.kind === 'contrat') || null, answer: q && q.state === 'done' ? q : null, open: partsOf(S, t).some(x => /^[ko]467$/.test(x.cat)) };
});

/* ---- Les questions : une clé fixe, même si le montant change ---- */
// Sans année précise : toutes les années notées, pour ne rien perdre au 1er janvier
export function found(S, e, y) {
  if (y == null) { const m = new Map(), Y9 = new Set([(S.now || new Date()).getFullYear(), ...S.txs.filter(t => !t.past).map(t => +t.date.slice(0, 4))]); [...Y9].sort().forEach(k => found(S, e, k).forEach(q => m.set(q.id, q))); return [...m.values()]; }
  const q = [], Y = String(y), add = (k, text, amount, pos = 50) => q.push({ id: k, text, amount: amount == null ? null : r2(amount), pos, personal: false, own: false }), co = e && C.ent(S, e).regime !== 'perso', mine = t => !e || t.entity === e;
  C.whole(S).filter(t => t.date.startsWith(Y) && !t.past && partsOf(S, t).some(x => mine(x) && /^[ko]467$/.test(x.cat))).forEach(t => add('argent~' + t.id, `${fr(t.date)}, ${t.party || t.label}, ${nf(t.amount)} DA : sous quel contrat ? Capital, somme à rendre, vente ou aide ?`, t.amount, 10));
  tooEarly(S, e || undefined).forEach(x => add('debut~' + x.e.id, `${x.L.length} vente${x.L.length > 1 ? 's' : ''} au nom de ${x.e.name} (${nf(x.sum)} DA) avant sa date de début, le ${fr(x.e.start)} : date à corriger, ou ventes à régulariser ? Quelles factures manquent ?`, x.sum));
  const m = e && S.settings['encaisse~' + e]; if (m && m.amount != null) add('compte~' + e, `${nf(m.amount)} DA comptés en main le ${fr(m.at)}, venus des retraits. Ils restent dans les espèces à expliquer.${m.amount > withdrawals(S, e).open + .01 ? ' Attention : c’est plus que ce qui reste à expliquer. À recompter.' : ''}`, m.amount, 70);
  const PV = S.txs.filter(t => t.cat === 'pav' && t.date.startsWith(Y)); if (PV.length && co) add('formation~' + Y, 'Une formation est vendue en ligne, vendeur pas encore confirmé : quelle activité doit la déclarer, depuis quelle date, avec quelle TVA et quelles factures ? Je peux t’envoyer le détail.', null, 40); else if (PV.length) add('formation~' + Y, `${nf(sum(PV))} DA de ventes (${PV.length}) reçues sur un compte privé, vendeur pas encore confirmé : quelle activité doit les déclarer, depuis quelle date, avec quelle TVA et quelles factures ?`, sum(PV), 40);
  const VF = S.txs.filter(t => t.date.startsWith(Y) && t.type === 'out' && mine(t) && !t.invoiceId && C.tvaOf(S, t) > 0 && !(t.billed > 0)), vt = r2(VF.reduce((s, t) => s + C.tvaOf(S, t), 0)); if (VF.length) add(`tvapayee~${e}~${Y}`, `${nf(vt)} DA de TVA récupérée sans facture vérifiée, sur ${VF.length} dépense${VF.length > 1 ? 's' : ''} : garder ou enlever ?`, vt);
  const V0 = S.txs.filter(t => t.date.startsWith(Y) && t.type === 'in' && mine(t) && /TVA à confirmer/.test(t.note || '')); if (V0.length) add(`tvavente~${e}~${Y}`, `${nf(sum(V0))} DA de ventes notées sans TVA : quel taux appliquer ?`, sum(V0));
  const K = e ? cashOut(S, e) : null; if (K && K.open > 0) add('retraits~' + e, `${nf(K.open)} DA d’espèces retirées restent à expliquer, sur ${nf(K.total)} DA retirés. Comment les noter sans papier ?`, K.open, 80);
  if (e && C.ent(S, e).regime === 'reel') {
    const v = C.associate(S, e), o = S.settings['opening~' + e]; if (v < -1) add('associe~' + e, `Le dirigeant doit ${nf(v)} DA à la société : comment régulariser ?`, -v, 60);
    if (o && !S.ods.some(x => x.id === `ouv-${e}-${o.year}`)) { add(`caisse~${e}~${o.year}`, `Bilan au 31/12/${o.year} : de quoi sont faits les ${nf(o.cash)} DA en banque et en caisse ? La caisse a-t-elle été comptée ?`, o.cash, 20); if (o.debts > 0) add(`dettes~${e}~${o.year}`, `Bilan au 31/12/${o.year} : à qui sont dus les ${nf(o.debts)} DA d’autres dettes, nom par nom ?`, o.debts, 30); }
  }
  return q;
}
// Questions trouvées par l'outil + questions ajoutées + celles déjà envoyées ou répondues. La réponse suit la clé.
export function asks(S, e, y) {
  const R = new Map((S.asks || []).filter(x => x.entity === e).map(x => [x.id, x])), L = found(S, e, y).map(q => { const r = R.get(q.id); R.delete(q.id); return r ? { ...r, text: q.text, amount: q.amount, pos: q.pos, live: true } : { ...q, entity: e, state: 'draft', files: [], answer: '', live: true }; });
  return [...L, ...[...R.values()].filter(r => r.own || r.state !== 'draft')].sort((a, b) => a.pos - b.pos || (b.amount || 0) - (a.amount || 0));
}
export const letter = (S, e, L) => `Bonjour,\n\nPour ${C.ent(S, e).name}, j’ai ${L.length === 1 ? 'une question' : L.length + ' questions'} :\n\n${L.map((q, i) => `${i + 1}. ${q.text}`).join('\n\n')}\n\nTu peux me répondre par message, ou m’envoyer le papier. Merci.`;
// Les sujets de la page, et combien attendent une réponse
export function subjects(S, e) { const M = money(S, e), Q = asks(S, e), n = k => Q.filter(q => q.state === k).length; return { M, ask: M.filter(x => !x.a), Q, draft: n('draft'), sent: n('sent'), answered: n('answered'), done: n('done') }; }
