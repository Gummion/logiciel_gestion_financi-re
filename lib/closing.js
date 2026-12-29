// Pièces à préparer : par prêt, et pour chaque entité, chaque mois et chaque année.
import * as C from './core.js';
export function papersFor(S, l) {
  const k = C.loanRule(S, l.from, l.to, l.link).kind, cap = k === 'cca', grp = k === 'group';
  return [
    { k: 'convention', t: cap ? 'Convention d’avance signée' : grp ? 'Convention de trésorerie signée' : 'Contrat de prêt signé', d: 'Montant, durée, intérêts, remboursement.', before: true, gen: 'convention' },
    ...(cap || grp ? [{ k: 'decision', t: 'Décision de l’associé unique', d: 'Elle approuve la convention, dans le registre des décisions.', before: true, gen: 'decision' }] : []),
    ...(grp ? [{ k: 'lien', t: 'Preuve du lien de capital', d: 'Statuts ou registre des actions des deux sociétés.', before: true }] : []),
    ...(cap ? [{ k: 'origine', t: 'Origine des fonds', d: 'Relevé du compte qui prête, avant le versement.', before: true }] : []),
    { k: 'preuve', t: 'Preuve du virement', d: 'Avis de débit et avis de crédit. Évite les espèces.' }, { k: 'recu', t: 'Reçu des fonds', d: 'La société reconnaît avoir reçu l’argent.', gen: 'recu' },
    ...(l.rate > 0 && l.from ? [{ k: 'retenue', t: 'Retenue à la source sur les intérêts', d: '10 % en principe, déclarés avec la G50 du mois.' }] : []),
    ...(l.from ? [{ k: 'annexe', t: 'Mention dans l’annexe des comptes', d: 'Parties liées, comme le demandent le SCF et l’IAS 24.', gen: 'parties' }] : []),
  ];
}
const inP = (t, p) => t.date.startsWith(p);
export function closing(S, E, p) { // done : true ou false si l'outil le sait seul, sinon à cocher
  const month = p.length === 7, T = S.txs.filter(t => inP(t, p)), mine = T.filter(t => t.entity === E.id && t.type !== 'transfer'), end = month ? C.addDays(C.addMonths(p + '-01', 1), -1) : p + '-12-31', L = [], add = (k, t, d, x = {}) => L.push({ k, t, d, ...x }), Y = p.slice(0, 4);
  const inbox = T.filter(t => t.entity === E.id && t.status === 'inbox').length, exp = mine.filter(t => t.type === 'out' && !/^(cifu|ctva|cibs|c635|o455|o164)$/.test(t.cat)), noFile = exp.filter(t => !t.file).length, accs = S.accounts.filter(a => a.entity === E.id && !a.archived && !a.hidden), rec = accs.filter(a => S.recons.some(r => r.account === a.id && r.date >= C.addDays(end, -5) && r.date <= C.addDays(end, 20) && Math.abs(r.real - r.book) < 1)).length;
  if (month) {
    add('classe', 'Opérations toutes classées', inbox ? `${inbox} à classer` : 'Rien en attente', { done: !inbox, go: 'argent/classer' });
    add('pieces', 'Un justificatif par dépense', noFile ? `${noFile} dépense${noFile > 1 ? 's' : ''} sans photo ni facture` : exp.length ? 'Toutes justifiées' : 'Aucune dépense', { done: !noFile, go: 'argent' });
    if (accs.length) add('banque', 'Soldes rapprochés', rec === accs.length ? 'Banque, CCP et caisse concordent' : `${rec} compte${rec > 1 ? 's' : ''} sur ${accs.length} vérifié${rec > 1 ? 's' : ''} en fin de mois`, { done: rec === accs.length, doc: { k: 'rapprochement', ent: E.id, y: Y } });
    if (E.regime === 'reel') { add('ventes', 'Factures de vente émises et numérotées', 'Sans trou dans la numérotation', { doc: { k: 'factures', ent: E.id, y: Y } }); add('caisse', 'Brouillard de caisse', 'Entrées et sorties d’espèces, jour par jour', { doc: { k: 'releve', y: Y, scope: (accs.find(a => a.type === 'cash') || {}).id } }); const g = C.deadlines(S, E.id, +C.addDays(end, 1).slice(0, 4)).find(t => t.doc === 'g50:' + p); add('g50', 'G50 préparée et déposée', g ? 'Avant le ' + g.date.split('-').reverse().join('/') : '', { ...(g ? { done: !!g.done, tax: g.key } : {}), doc: { k: 'g50', ent: E.id, ym: p } }); if (E.staff) { add('paie', 'Bulletins et livre de paie', 'Préparés par le comptable'); add('cnas', 'Déclaration et paiement CNAS', 'Dans les 30 jours en général'); } add('valide', 'Mois validé en comptabilité', (S.locks[E.id] || '') >= end ? 'Écritures verrouillées' : 'Par toi ou par le comptable', { done: (S.locks[E.id] || '') >= end, go: 'entreprise/comptabilite' }); }
    if (E.regime === 'ifu') { add('recettes', 'Registre des recettes à jour', 'Chaque encaissement, dans l’ordre', { doc: { k: 'registre', ent: E.id, y: Y } }); add('factures', 'Factures remises aux clients', 'Avec la mention IFU, sans TVA', { doc: { k: 'factures', ent: E.id, y: Y } }); }
    if (E.regime === 'perso') add('avances', 'Avances à la société notées', 'Ce que tu as payé pour elle avec ton argent', { go: 'entreprise/prets' });
    return L;
  }
  if (E.regime === 'reel') {
    const cl = S.closings.some(c => c.entity === E.id && +c.year === +Y), d = k => ({ doc: { k, ent: E.id, y: Y } });
    add('inventaire', 'Inventaire des stocks au 31 décembre', cl ? 'Saisi' : 'À compter puis à saisir', { done: cl, go: 'entreprise/comptabilite' }); add('livre', 'Livre d’inventaire', 'Tout ce que la société possède et doit', d('inventaire')); add('amort', 'Tableau des amortissements', 'Machines, matériel, marques', d('amort')); add('cutoff', 'Charges et produits rattachés à l’année', 'Factures à recevoir, charges payées d’avance'); add('provisions', 'Créances douteuses et provisions', 'Clients qui ne paieront peut-être pas', d('agee')); add('cca', 'Comptes courants et prêts justifiés', 'Un contrat pour chaque solde', d('parties'));
    add('etats', 'Bilan, résultat, flux et capitaux propres', 'Les quatre états du SCF', d('pack')); add('annexe', 'Annexe des comptes', 'Méthodes, détails, parties liées', d('annexe')); add('gestion', 'Rapport de gestion', 'Ce qui s’est passé et ce qui vient', { paper: 'gestion' }); add('pv', 'Décision d’approbation et d’affectation du résultat', 'Avant le 30 juin en général', { paper: 'pv' }); add('liasse', 'Liasse fiscale et G4', 'Par le comptable', d('ibs')); add('cnrc', 'Comptes déposés au CNRC', 'Garde le récépissé'); add('clos', 'Année validée en comptabilité', 'Écritures verrouillées', { done: (S.locks[E.id] || '') >= end, go: 'entreprise/comptabilite' });
  }
  if (E.regime === 'ifu') { const d = k => ({ doc: { k, ent: E.id, y: Y } }); add('registre', 'Registre annuel des recettes et dépenses', 'Total des encaissements de l’année', d('registre')); add('g12b', 'G12 bis, chiffre réel de l’année', 'En janvier suivant', d('ifu')); add('g12', 'G12, prévision de l’année', 'Avant le 30 juin', d('ifu')); add('casnos', 'Attestation CASNOS à jour', 'À garder pour les clients'); add('plafond', 'Plafond de chiffre d’affaires respecté', C.ifuCa(S, E.id, Y) <= C.rules(S).ifuCap ? 'Sous le plafond' : 'Plafond dépassé', { done: C.ifuCa(S, E.id, Y) <= C.rules(S).ifuCap }); }
  if (E.regime === 'perso') { add('revenus', 'Tes revenus de l’année réunis', 'Salaire, rémunération, dividendes, loyers', { doc: { k: 'registre', ent: E.id, y: Y } }); add('g1', 'Déclaration de revenus (G1), si tu es concerné', 'À vérifier avec le comptable : elle dépend de tes revenus'); add('creances', 'Ce que la société te doit', 'Solde de ton compte courant', { go: 'entreprise/prets' }); }
  return L;
}
export const closeState = (S, E, p) => { const L = closing(S, E, p).map(i => { const c = S.checks.find(x => x.id === [E.id, p, i.k].join('~')); return { ...i, auto: i.done !== undefined && !i.tax, done: i.done ?? !!(c && c.done), file: c && c.file, note: c && c.note }; }); return { L, done: L.filter(i => i.done).length, all: L.length }; };
