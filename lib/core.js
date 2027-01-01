// Moteur : catégories SCF, lecture des phrases, grand livre, impôts, prévisions. Fonctions pures, partagées par le serveur et l'écran.
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (s, n) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(y, m - 1 + n, 1); const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); return iso(new Date(t.getFullYear(), t.getMonth(), Math.min(d, last))); };
const days = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const r2 = x => Math.round((x + Number.EPSILON * Math.sign(x)) * 100) / 100;
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// id, compte SCF, libellé, sens, groupe, mots-clés
const DEFAULT_CATS = [
  ['v701', '701', 'Ventes de produits finis', 'in', 'Ventes', 'gummies sticks boites produit produits commande commandes pharmacie'],
  ['v700', '700', 'Ventes de marchandises', 'in', 'Ventes', 'revente marchandise marchandises'],
  ['v706', '706', 'Prestations et produits numériques', 'in', 'Ventes', 'guide ebook formation prestation service consulting accompagnement abonnement commission'],
  ['v708', '708', 'Autres activités annexes', 'in', 'Ventes', ''],
  ['s74', '74', "Subvention d'exploitation", 'in', 'Autres revenus', 'subvention prix concours'],
  ['a75', '758', 'Autres produits', 'in', 'Autres revenus', 'remboursement rembourse'],
  ['f76', '768', 'Produits financiers', 'in', 'Autres revenus', 'interets'],
  ['k101', '101', 'Apport en capital', 'in', 'Financement', 'capital investisseur asf'],
  ['k455', '455', "Avance de l'associé", 'in', 'Financement', 'avance apport'],
  ['k164', '164', 'Emprunt reçu', 'in', 'Financement', 'emprunt credit pret'],
  ['k467', '467', 'Reçu, à qualifier avec le comptable', 'in', 'Financement', ''],
  ['o467', '467', 'Payé pour quelqu’un, à me rendre', 'out', 'Financement', ''],
  ['k131', '131', "Subvention d'équipement", 'in', 'Financement', ''],
  ['c601', '601', 'Matières premières', 'out', 'Achats', 'matiere matieres premiere premieres ingredient ingredients extrait pectine vitamine vitamines vinaigre'],
  ['c602', '602', 'Emballages et fournitures de production', 'out', 'Achats', 'emballage emballages packaging etiquette etiquettes flacon flacons sachet sachets carton cartons'],
  ['c600', '600', 'Marchandises à revendre', 'out', 'Achats', 'marchandise marchandises stock'],
  ['c604', '604', 'Études et prestations achetées', 'out', 'Achats', 'faconnage analyse analyses laboratoire labo test tests'],
  ['c607', '607', 'Fournitures, eau, électricité', 'out', 'Achats', 'electricite sonelgaz eau seaal fourniture fournitures papier bureau essence carburant naftal gaz'],
  ['c611', '611', 'Sous-traitance', 'out', 'Services', 'sous-traitance soustraitance soustraitant'],
  ['c613', '613', 'Loyer et locations', 'out', 'Services', 'loyer location local'],
  ['c615', '615', 'Entretien et réparations', 'out', 'Services', 'entretien reparation maintenance menage plombier'],
  ['c616', '616', 'Assurances', 'out', 'Services', 'assurance assurances'],
  ['c617', '617', 'Recherche et formulation', 'out', 'Services', 'recherche formulation r&d'],
  ['c618', '618', 'Documentation, logiciels, formation', 'out', 'Services', 'logiciel abonnement claude vercel canva figma documentation formation hebergement domaine saas'],
  ['c621', '621', 'Personnel extérieur, freelances', 'out', 'Services', 'freelance designer monteur videaste'],
  ['c622', '622', 'Honoraires', 'out', 'Services', 'comptable avocat notaire honoraires consultant commissaire'],
  ['c623', '623', 'Publicité et marketing', 'out', 'Services', 'pub publicite facebook instagram meta tiktok ads sponsor influenceur flyer marketing salon impression'],
  ['c624', '624', 'Transport et livraison', 'out', 'Services', 'livraison transport yalidine zr transporteur expedition fret colis'],
  ['c625', '625', 'Déplacements et réceptions', 'out', 'Services', 'taxi yassir heetch vol billet avion hotel deplacement mission repas restaurant visa'],
  ['c626', '626', 'Téléphone et internet', 'out', 'Services', 'telephone internet djezzy mobilis ooredoo idoom flexy recharge'],
  ['c627', '627', 'Frais bancaires', 'out', 'Services', 'frais agios commission bancaire banque tenue'],
  ['c628', '628', 'Autres services', 'out', 'Services', ''],
  ['c631', '631', 'Salaires', 'out', 'Personnel', 'salaire salaires paie employe ouvrier prime'],
  ['c635', '635', 'Cotisations sociales (CNAS, CASNOS)', 'out', 'Personnel', 'cnas casnos cotisation'],
  ['c645', '645', 'Impôts et taxes divers', 'out', 'Impôts', 'timbre taxe taxes cnrc enregistrement vignette'],
  ['cifu', '645', 'IFU payé', 'out', 'Impôts', 'ifu g12'],
  ['ctva', '4455', 'TVA payée (G50)', 'out', 'Impôts', 'tva g50'],
  ['cibs', '444', 'IBS payé', 'out', 'Impôts', 'ibs acompte'],
  ['cdou', '44566', 'TVA payée en douane', 'out', 'Impôts', 'douane douanes'],
  ['plo', '', 'Argent prêté ou rendu', 'out', 'Personnel (privé)', ''],
  ['pli', '', 'Argent emprunté ou récupéré', 'in', 'Personnel (privé)', ''],
  ['c442', '442', 'Retenue à la source versée', 'out', 'Impôts', 'retenue'],
  ['c658', '658', 'Autres charges', 'out', 'Autres charges', 'divers don'],
  ['c656', '656', 'Amendes et pénalités', 'out', 'Autres charges', 'amende penalite majoration'],
  ['c661', '661', "Intérêts d'emprunt", 'out', 'Autres charges', 'interet interets'],
  ['i215', '215', 'Machines et matériel de production', 'out', 'Investissements', 'machine machines melangeur ensacheuse remplisseuse cuve'],
  ['i218', '218', 'Informatique, mobilier, véhicule', 'out', 'Investissements', 'ordinateur pc laptop imprimante mobilier meuble chaise vehicule voiture climatiseur'],
  ['i213', '213', 'Travaux et aménagements', 'out', 'Investissements', 'travaux amenagement peinture carrelage'],
  ['i204', '204', 'Logiciels et sites développés', 'out', 'Investissements', ''],
  ['i205', '205', 'Marques et brevets', 'out', 'Investissements', 'inapi brevet marque depot'],
  ['i275', '275', 'Cautions versées', 'out', 'Investissements', 'caution'],
  ['o164', '164', "Remboursement d'emprunt", 'out', 'Financement', 'echeance mensualite'],
  ['o455', '455', "Retrait ou remboursement de l'associé", 'out', 'Financement', 'prelevement'],
  ['pin', '', 'Revenu personnel', 'in', 'Personnel (privé)', 'bourse'],
  ['pav', '', 'Vente, vendeur à confirmer', 'in', 'Personnel (privé)', ''],
  ['p1', '', 'Alimentation et courses', 'out', 'Personnel (privé)', 'courses superette pain cafe'],
  ['p2', '', 'Logement et maison', 'out', 'Personnel (privé)', 'maison'],
  ['p3', '', 'Santé', 'out', 'Personnel (privé)', 'medecin medicament dentiste'],
  ['p4', '', 'Famille et cadeaux', 'out', 'Personnel (privé)', 'famille cadeau maman mere pere'],
  ['p5', '', 'Transport personnel', 'out', 'Personnel (privé)', ''],
  ['p6', '', 'Loisirs, sorties, habits', 'out', 'Personnel (privé)', 'sortie cinema vetement vetements habits sport'],
  ['p7', '', 'Loyer personnel', 'out', 'Personnel (privé)', ''],
  ['p8', '', 'Téléphone et internet personnels', 'out', 'Personnel (privé)', ''],
  ['p9', '', 'Autre dépense personnelle', 'out', 'Personnel (privé)', 'perso'],
  ['w471i', '471', 'À justifier (entrée)', 'in', 'À justifier', ''],
  ['w471o', '471', 'À justifier (sortie)', 'out', 'À justifier', ''],
].map(([id, acc, label, dir, group, kw]) => ({ id, acc, label, dir, group, kw: kw.split(' ').filter(Boolean) }));
// Catégories réellement utilisées : celles de la base, modifiables par le propriétaire.
const CATS = [], CAT = {};
function setCats(list) { CATS.length = 0; Object.keys(CAT).forEach(k => delete CAT[k]); list.forEach(c => { const x = { ...c, kw: Array.isArray(c.kw) ? c.kw : String(c.kw || '').split(/[ ,]+/).filter(Boolean) }; CATS.push(x); CAT[x.id] = x; }); }
setCats(DEFAULT_CATS);
// Mouvements tels que la banque les voit : une dépense divisée compte une seule fois
const whole = S => (S.split || []).length ? S.txs.filter(t => !t.part).concat(S.split) : S.txs;
const isSale = c => /^70/.test((CAT[c] || {}).acc || '');
const isPerso = c => (CAT[c] || {}).group === 'Personnel (privé)';

const PLAN = { 109: 'Autres fonds propres', 12: 'Résultat de l’année précédente', 538: 'Espèces retirées, en main', 539: 'Caisse du bilan, pas encore comptée', 101: 'Capital émis', 106: 'Réserves', 11: 'Report à nouveau', 131: "Subventions d'équipement", 164: 'Emprunts bancaires', 204: 'Logiciels', 205: 'Marques et brevets', 211: 'Terrains', 213: 'Constructions et aménagements', 215: 'Matériel et outillage', 218: 'Autres immobilisations corporelles', 275: 'Dépôts et cautionnements versés', 2804: 'Amort. logiciels', 2805: 'Amort. marques et brevets', 2813: 'Amort. constructions', 2815: 'Amort. matériel', 2818: 'Amort. autres immob.', 30: 'Stocks de marchandises', 31: 'Matières premières', 35: 'Stocks de produits finis', 401: 'Fournisseurs', 404: "Fournisseurs d'immobilisations", 411: 'Clients', 421: 'Personnel, rémunérations dues', 431: 'Sécurité sociale', 444: 'État, impôt sur les résultats', 4455: 'TVA à décaisser', 44562: 'TVA déductible sur immobilisations', 44566: 'TVA déductible sur biens et services', 4457: 'TVA collectée', 4458: 'TVA en attente du paiement', 419: 'Clients, avances reçues', 442: 'État, retenues à la source', 447: 'Autres impôts, droit de timbre', 451: 'Opérations groupe', 467: 'Autres comptes débiteurs ou créditeurs', 455: "Associé, compte courant", 471: "Compte d'attente", 666: 'Pertes de change', 766: 'Gains de change', 72: 'Production stockée', 681: 'Dotations aux amortissements', 695: 'Impôt sur les bénéfices (estimé)', 74: "Subventions d'exploitation" };
DEFAULT_CATS.forEach(c => { if (c.acc && !PLAN[c.acc]) PLAN[c.acc] = c.label; });

const RULES = { tva: 19, tvaRed: 9, ibsMin: 10000, ifuRate: 0.5, ifuMin: 10000, ifuCap: 5000000, casnosAE: 24000, casnosMin: 43200, startupYears: 4, cashTva: 100000, stampCap: 10000, dur204: 5, dur205: 10, dur213: 20, dur215: 10, dur218: 5, fx: { EUR: 150, USD: 138 }, million: 1000000 };

const rules = S => Object.assign({}, RULES, S.cfg.rules || {}, { fx: Object.assign({}, RULES.fx, (S.cfg.rules || {}).fx) });
const ent = (S, id) => (S.cfg.entities || []).find(e => e.id === id) || {};
const act = (S, id) => (S.cfg.activities || []).find(e => e.id === id) || {};
const accById = (S, id) => S.accounts.find(a => a.id === id);
const fxNow = (S, cur) => !cur || cur === 'DZD' ? 1 : (rules(S).fx[cur] || 1);
const dzd = t => r2(t.amount * (t.rate || 1));

function stamp(ttc, R) { // droit de timbre sur règlement en espèces
  if (ttc <= 300) return 0;
  const p = ttc <= 30000 ? 1 : ttc <= 100000 ? 1.5 : 2;
  return Math.min(R.stampCap, Math.max(5, Math.ceil(ttc / 100) * p));
}
function invTotals(v, R) {
  const by = {}; let ht = 0;
  (v.lines || []).forEach(l => { const h = r2((+l.q || 0) * (+l.p || 0)); ht += h; by[+l.t || 0] = (by[+l.t || 0] || 0) + h; });
  ht = r2(ht); let tva = 0; const rates = Object.keys(by).map(Number).sort((a, b) => a - b).map(r => { const x = r2(by[r] * r / 100); tva += x; return { r, base: r2(by[r]), tva: x }; });
  tva = r2(tva); const ttc = r2(ht + tva);
  const st = v.pay === 'cash' && (v.kind === 'sale') ? stamp(ttc, R) : 0;
  return { ht, tva, ttc, stamp: st, total: r2(ttc + st), rates };
}
// Timbre réellement dû : seulement sur ce qui est payé en espèces. Avant tout paiement, celui qui est prévu.
function stampDue(S, v, upTo) { const R = rules(S), ttc = invTotals({ ...v, pay: 'transfer' }, R).ttc, P = S.txs.filter(t => t.invoiceId === v.id && !t.past && (!upTo || upTo(t))), c = P.filter(t => t.mode === 'cash').reduce((s, t) => s + dzd(t), 0); return v.kind !== 'sale' ? 0 : c > 0 ? stamp(Math.min(c, ttc), R) : !P.length && v.pay === 'cash' ? stamp(ttc, R) : 0; }
// Réglé sans argent : dettes annulées l'une contre l'autre, ou abandonnées
const setsOf = (S, t, id) => (S.sets || []).filter(x => !x.voidAt).flatMap(x => x.parts.filter(p => p.t === t && p.id === id).map(p => ({ x, v: +p.v })));
const setPaid = (S, t, id) => r2(setsOf(S, t, id).reduce((s, p) => s + p.v, 0));
// Paiements d'une facture, compensations comprises : pour la TVA des services, compenser c'est payer
const paysOf = (S, v) => S.txs.filter(t => t.invoiceId === v.id).concat(setsOf(S, 'inv', v.id).filter(p => p.x.kind === 'net').map(p => ({ id: 'set~' + p.x.id, invoiceId: v.id, type: v.kind === 'purchase' ? 'out' : 'in', amount: p.v, rate: 1, date: p.x.date, at: p.x.at, mode: 'set' })));
const invPaid = (S, id) => r2(setPaid(S, 'inv', id) + r2(((v) => v && v.kind === 'sale' ? invTotals(v, rules(S)).stamp - stampDue(S, v) : 0)(S.invoices.find(v => v.id === id)) + S.invoices.filter(v => v.kind === 'avoir' && v.ref === id).reduce((s, v) => s + invTotals(v, rules(S)).total, 0) + S.txs.filter(t => t.invoiceId === id).reduce((s, t) => s + dzd(t) * ((t.type === 'in') === (S.invoices.find(v => v.id === id) || {}).kind?.startsWith('purchase') ? -1 : 1), 0)));

// À qui la société doit : un salaire, une cotisation ou une taxe n'est pas une dette de fournisseur
const oweAcc = v => { const a = (CAT[v.cat] || {}).acc || ''; return v.past && v.by ? '467' : /^2/.test(a) ? '404' : !v.past ? '401' : v.cat === 'ctva' ? '4455' : v.cat === 'cibs' ? '444' : a === '631' ? '421' : a === '635' ? '431' : /^64/.test(a) ? '447' : '401'; };
// Service (formation, conseil) : la TVA est due quand le client paie. Produit : à la facture.
const isService = (l, v) => l.n ? l.n === 's' : /^706/.test((CAT[v.cat] || {}).acc || '');
function serviceVat(v) { const by = {}; (v.lines || []).forEach(l => { if (isService(l, v) && +l.t) by[+l.t] = r2((by[+l.t] || 0) + r2((+l.q || 0) * (+l.p || 0))); }); return Object.entries(by).map(([r, b]) => ({ r: +r, b, t: r2(b * r / 100) })); }
const invServiceVat = (S, v) => ent(S, v.entity).regime === 'reel' ? r2(serviceVat(v).reduce((s, x) => s + x.t, 0)) : 0;
function balances(S, upTo) { // solde de chaque compte, dans sa monnaie
  const b = {}; S.accounts.forEach(a => b[a.id] = +a.opening || 0);
  S.txs.forEach(t => {
    if (t.past || (upTo && t.date > upTo)) return; // payé avant : déjà compté dans le solde de départ
    if (t.accountId in b) b[t.accountId] += t.type === 'in' ? t.amount : -t.amount;
    if (t.type === 'transfer' && t.toId in b) b[t.toId] += t.toAmount ?? t.amount;
  });
  for (const k in b) b[k] = r2(b[k]); return b;
}
const totalDzd = (S, b = balances(S)) => r2(S.accounts.reduce((s, a) => s + b[a.id] * fxNow(S, a.cur), 0));

// ---- Grand livre d'une société (SCF, partie double) ----
function gl(a) { return a.gl || (a.type === 'cash' ? '53' : a.type === 'ccp' ? '517' : '512'); }
function tvaOf(S, t) { // TVA récupérable ou collectée contenue dans une opération directe
  const R = rules(S), e = ent(S, t.entity); if (e.regime !== 'reel' || !t.tvaRate || t.invoiceId || t.type === 'transfer') return 0;
  if (t.type === 'out' && (!t.bill || (t.mode === 'cash' && dzd(t) > R.cashTva))) return 0;
  const x = dzd(t); return r2(x - x / (1 + t.tvaRate / 100));
}
// Valeur en dinars : pour une vente de devises, les dinars vraiment reçus
const valOf = (S, t) => t.type === 'transfer' && t.toAmount != null && ((accById(S, t.toId) || {}).cur || 'DZD') === 'DZD' ? r2(t.toAmount) : dzd(t);
function ledger(S, eid, upTo) {
  let before0 = false; const R = rules(S), E = ent(S, eid), out = [], push = (date, jr, ref, label, lines, src) => { lines = lines.filter(l => Math.abs(l.d || 0) > 0.004 || Math.abs(l.c || 0) > 0.004).map(l => ({ acc: String(l.acc), d: r2(l.d || 0), c: r2(l.c || 0), r: l.r, b: l.b, party: l.party, ...(l.nd ? { nd: true } : {}), ...(l.sv ? { sv: true } : {}) }))
    .map(l => l.d < 0 ? { ...l, d: 0, c: -l.d } : l.c < 0 ? { ...l, c: 0, d: -l.c } : l); if (lines.length) out.push({ date, jr, ref: ref || '', label, lines, src, ...(before0 ? { past: true } : {}) }); };
  const own = S.accounts.filter(a => a.entity === eid), link = other => other !== eid && ent(S, other).regime === 'reel' ? '451' : '455'; // autre société : groupe ; toi : compte courant d'associé
  // À-nouveaux : chaque compte à sa propre date. L'origine de l'argent est celle qu'Aziz a déclarée, sinon compte d'attente 471
  own.filter(a => +a.opening && a.openingDate && !(upTo && a.openingDate > upTo)).forEach(a => { const v = r2(a.opening * (a.openingRate || fxNow(S, a.cur))), O = (a.origin || []).filter(o => o.v), rest = r2(v - O.reduce((s, o) => s + o.v, 0)); push(a.openingDate, 'AN', '', 'Solde de départ, ' + a.name, [{ acc: gl(a), d: v }, ...O.map(o => ({ acc: o.acc, c: o.v })), { acc: '471', c: rest }]); });
  // Payé ou encaissé avant les soldes : d'où venait cet argent, d'après Aziz. Sinon, il reste en attente (471)
  const base0 = own.map(a => a.openingDate).filter(Boolean).sort()[0], from0 = (((S.settings || {}).past || {}).origin || {})[eid] || {}, G0 = Object.entries(from0).filter(([, v]) => +v);
  if (base0 && G0.length && !(upTo && base0 > upTo)) push(base0, 'OD', '', 'Origine de l’argent d’avant', [{ acc: '471', d: G0.reduce((s, [, v]) => s + +v, 0) }, ...G0.map(([acc, v]) => ({ acc, c: +v }))]);
  // Stocks de l'année d'avant : point de départ de la variation
  const firstD = [...own.map(a => a.openingDate), ...S.txs.filter(t => t.entity === eid).map(t => t.date), ...S.invoices.filter(v => v.entity === eid && !/proforma|draft/.test(v.kind)).map(v => v.date)].filter(Boolean).sort()[0], c0 = firstD && S.closings.find(c => c.entity === eid && +c.year === +firstD.slice(0, 4) - 1);
  if (c0) { const T = r2((+c0.s30 || 0) + (+c0.s31 || 0) + (+c0.s35 || 0)); push(firstD.slice(0, 4) + '-01-01', 'AN', '', 'Stocks au 31/12/' + c0.year, [{ acc: '30', d: +c0.s30 || 0 }, { acc: '31', d: +c0.s31 || 0 }, { acc: '35', d: +c0.s35 || 0 }, { acc: '11', c: T }]); }
  // Devises : coût moyen par compte, l'écart à la sortie est un gain ou une perte de change
  const fxGain = {}; own.filter(a => a.cur && a.cur !== 'DZD').forEach(a => { let q = +a.opening || 0, val = r2(q * (a.openingRate || fxNow(S, a.cur))); S.txs.filter(t => !t.past && (t.accountId === a.id || t.toId === a.id)).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : x.at < y.at ? -1 : 1).forEach(t => { const other = accById(S, t.accountId === a.id ? t.toId : t.accountId) || {}; if (t.accountId === a.id && t.type !== 'in') { const v = valOf(S, t), cost = q > 0 ? (Math.abs(q - t.amount) < .005 ? val : r2(val * Math.min(1, t.amount / q))) : v; if (!(t.type === 'transfer' && other.cur === a.cur)) { fxGain[t.id] = r2(v - cost); val = r2(val - cost); } else val = r2(val - v); q = r2(q - t.amount); } else { q = r2(q + (t.type === 'transfer' ? t.toAmount ?? t.amount : t.amount)); val = r2(val + valOf(S, t)); } }); });
  const fxl = (t, a) => { const g = fxGain[t.id]; return !g || a.entity !== eid ? [] : g > 0 ? [{ acc: gl(a), d: g }, { acc: '766', c: g }] : [{ acc: '666', d: -g }, { acc: gl(a), c: -g }]; };
  for (const t of S.txs) {
    if (upTo && t.date > upTo) continue;
    before0 = !!t.past; const a = accById(S, t.accountId) || {}, v = valOf(S, t), bk = x => t.past ? '471' : gl(x);
    if (t.type === 'transfer') {
      const b = accById(S, t.toId) || {}, A = a.entity === eid, B = b.entity === eid; if (!A && !B) continue;
      push(t.date, t.past ? 'OD' : 'TR', t.no, t.label || 'Transfert', [{ acc: B ? bk(b) : link(b.entity), d: v }, { acc: A ? bk(a) : link(a.entity), c: v }, ...fxl(t, a)], t.id); continue;
    }
    const mine = t.entity === eid, pays = a.entity === eid; if (!mine && !pays) continue;
    const fin = pays ? bk(a) : link(a.entity), jr = pays && !t.past ? (a.type === 'cash' ? 'CA' : 'BQ') : 'OD', inn = t.type === 'in';
    const fl = inn ? { acc: fin, d: v } : { acc: fin, c: v }, X = inn || t.past ? [] : fxl(t, a);
    if (!mine) { push(t.date, jr, t.no, ent(S, t.entity).regime === 'perso' ? `${inn ? 'Reçu' : 'Payé'} pour l’associé (hors société)` : t.label + ' (hors société)', [fl, inn ? { acc: link(t.entity), c: v } : { acc: link(t.entity), d: v }, ...X], t.id); continue; }
    const iv = t.invoiceId && S.invoices.find(x => x.id === t.invoiceId);
    if (iv) { const p = iv.kind === 'purchase' ? oweAcc(iv) : '411'; const before = x => x.date < t.date || (x.date === t.date && (x.at || '') < (t.at || '')) || (x.date === t.date && (x.at || '') === (t.at || '') && x.id < t.id), csh = x => x.mode === 'cash', st = iv.kind === 'sale' && inn && csh(t) && !t.past ? r2(stampDue(S, iv, x => csh(x) && (before(x) || x.id === t.id)) - (S.txs.some(x => x.invoiceId === iv.id && csh(x) && before(x)) ? stampDue(S, iv, x => csh(x) && before(x)) : 0)) : 0;
      if (iv.kind === 'purchase' && !inn && csh(t) && E.regime === 'reel') { const c0 = S.txs.filter(x => x.invoiceId === iv.id && csh(x) && before(x)).reduce((s, x) => s + dzd(x), 0), tv = invTotals(iv, R).tva, ac = (CAT[iv.cat] || {}).acc || '601'; if (tv && c0 <= R.cashTva && c0 + v > R.cashTva) push(t.date, 'OD', t.no, 'TVA non récupérable, facture payée en espèces', [{ acc: /^2/.test(ac) ? '645' : ac, d: tv }, { acc: /^2/.test(ac) ? '44562' : '44566', c: tv }], t.id); }
      push(t.date, jr, t.no, t.label + (iv.no && !t.label.includes(iv.no) ? ', facture ' + iv.no : ''), [fl, ...(st ? [{ acc: '447', c: st }] : []), inn ? { acc: p, c: r2(v - st), party: iv.party } : { acc: p, d: v, party: iv.party }, ...X, ...vatOnPay(S, E, iv, t, r2(v - st), before)], t.id); continue; }
    const acc = (CAT[t.cat] || {}).acc || '455', tv = tvaOf(S, t), ht = r2(v - tv);
    // Payé en espèces un autre jour que le retrait : l'argent passe par la main, puis la dépense tombe à sa vraie date
    if (t.day && t.day > t.date && !inn && pays && !t.past) { push(t.date, 'TR', t.no, 'Espèces retirées, ' + t.label, [{ acc: '538', d: v }, fl], t.id); if (!(upTo && t.day > upTo)) push(t.day, 'CA', t.no, t.label, [{ acc, d: ht, party: t.party }, { acc: /^2/.test(acc) ? '44562' : '44566', d: tv, r: t.tvaRate, b: ht }, { acc: '538', c: v }], t.id); continue; }
    push(t.date, jr, t.no, t.label, inn
      ? [fl, { acc, c: ht, party: t.party }, { acc: '4457', c: tv, r: t.tvaRate, b: ht }]
      : [{ acc, d: r2(ht + (t.wht || 0)), party: t.party, nd: t.cat === 'c661' && t.loanId && !interestOk(S, eid, t) }, { acc: '442', c: t.wht || 0 }, { acc: /^2/.test(acc) ? '44562' : '44566', d: tv, r: t.tvaRate, b: ht }, fl, ...X], t.id);
  }
  for (const iv of S.invoices) {
    if (iv.entity !== eid || /proforma|draft/.test(iv.kind) || (upTo && iv.date > upTo)) continue; before0 = !!iv.past;
    const T = invTotals(iv, R), acc = (CAT[iv.cat] || {}).acc || (iv.kind === 'purchase' ? '601' : '701'), reel = E.regime === 'reel', p = iv.party;
    if (iv.kind === 'purchase') push(iv.date, iv.past ? 'OD' : 'AC', iv.no, iv.past ? `${(iv.lines[0] || {}).d || 'Ancienne charge'}, ${p}` : 'Facture ' + p, [{ acc: iv.past && /^(ctva|cibs)$/.test(iv.cat) ? '471' : acc, d: reel ? T.ht : T.ttc, party: p }, ...(reel ? T.rates.map(x => ({ acc: /^2/.test(acc) ? '44562' : '44566', d: x.tva, r: x.r, b: x.base })) : []), { acc: oweAcc(iv), c: T.ttc, party: p }], iv.id);
    else { const g = iv.kind === 'avoir' ? -1 : 1, sv = reel ? serviceVat(iv) : [], svB = r => sv.find(x => x.r === r) || { b: 0, t: 0 }, sb = r2(sv.reduce((s, x) => s + x.b, 0)); push(iv.date, 'VT', iv.no, (g < 0 ? 'Avoir ' : 'Facture ') + p, [{ acc: '411', d: g * T.ttc, party: p }, { acc, c: g * r2(T.ht - sb), party: p }, { acc, c: g * sb, party: p, sv: true }, ...T.rates.map(x => ({ acc: '4457', c: g * r2(x.tva - svB(x.r).t), r: x.r, b: g * r2(x.base - svB(x.r).b) })), ...sv.map(x => ({ acc: '4458', c: g * x.t, r: x.r }))], iv.id); }
  }
  // Compensation et abandon : chaque ligne soldée par la bonne contrepartie
  before0 = false; for (const x of S.sets || []) { if (x.voidAt || x.entity !== eid || (upTo && x.date > upTo)) continue; const V = x.parts.filter(p => p.t === 'inv').map(p => ({ v: +p.v, iv: S.invoices.find(z => z.id === p.id) })).filter(p => p.iv), sale = p => p.iv.kind === 'sale', L = V.map(p => sale(p) ? { acc: '411', c: p.v, party: p.iv.party } : { acc: oweAcc(p.iv), d: p.v, party: p.iv.party });
    if (x.kind === 'net') V.filter(sale).forEach(p => { const me = 'set~' + x.id, bf = z => z.id !== me && (z.date < x.date || (z.date === x.date && (z.at || '') < (x.at || ''))); L.push(...vatOnPay(S, E, p.iv, { type: 'in' }, p.v, bf)); });
    else V.forEach(p => { if (!sale(p)) return L.push({ acc: '758', c: p.v }); const T = invTotals(p.iv, R), w = E.regime === 'reel' && !(S.journal || []).some(e => e.src === p.iv.id && !e.lines.some(l => l.acc === '4458')) ? r2(serviceVat(p.iv).reduce((s, z) => s + z.t, 0) * Math.min(1, p.v / T.ttc)) : 0; L.push({ acc: '4458', d: w }, { acc: '654', d: r2(p.v - w) }); });
    push(x.date, 'OD', '', (x.kind === 'net' ? 'Compensation, ' : 'Dette abandonnée, ') + x.person, L, x.id); }
  for (const o of S.ods) if (o.entity === eid && !(upTo && o.date > upTo)) push(o.date, /^ouv-/.test(o.id) ? 'AN' : 'OD', o.no, o.label, o.lines.map(l => ({ acc: l.acc, d: +l.d || 0, c: +l.c || 0, party: l.party })), o.id);
  if (!out.length) return (S.journal || []).filter(e => e.entity === eid && !(upTo && e.date > upTo));
  // Écritures d'inventaire, année par année
  const end = upTo || iso(S.now || new Date()), y0 = +out.map(e => e.date).sort()[0].slice(0, 4), y1 = +end.slice(0, 4);
  const assets = assetList(S, eid, R);
  let prev = { s30: +(c0 || {}).s30 || 0, s31: +(c0 || {}).s31 || 0, s35: +(c0 || {}).s35 || 0 }, deficits = [];
  for (let y = y0; y <= y1; y++) {
    const ye = y + '-12-31' < end ? y + '-12-31' : end, ys = y + '-01-01';
    for (const as of assets) { const d = depUpTo(as, ye) - depUpTo(as, addDays(ys, -1)); before0 = !!as.past; if (d > 0.004) push(ye, 'IN', '', 'Amortissement ' + as.label, [{ acc: '681', d }, { acc: '28' + as.acc.slice(1).replace(/^0/, '0'), c: d }]); }
    before0 = false; const cl = S.closings.find(c => c.entity === eid && +c.year === y);
    if (cl && ye === y + '-12-31') {
      const v30 = (+cl.s30 || 0) - prev.s30, v31 = (+cl.s31 || 0) - prev.s31, v35 = (+cl.s35 || 0) - prev.s35;
      push(ye, 'IN', '', 'Variation des stocks', [{ acc: '30', d: v30 }, { acc: '600', c: v30 }, { acc: '31', d: v31 }, { acc: '601', c: v31 }, { acc: '35', d: v35 }, { acc: '72', c: v35 }]);
      prev = { s30: +cl.s30 || 0, s31: +cl.s31 || 0, s35: +cl.s35 || 0 };
    }
    const F = fiscal(out, y, E, R, deficits, ye); deficits = F.next;
    if (F.ibs > 0) push(ye, 'IN', '', 'IBS estimé ' + y, [{ acc: '695', d: F.ibs }, { acc: '444', c: F.ibs }]);
  }
  const lock = (S.locks || {})[eid]; let all = out;
  if (lock) { // période validée : on lit les écritures figées, jamais un recalcul
    const fixed = (S.journal || []).filter(e => e.entity === eid && !(upTo && e.date > upTo));
    all = [...fixed, ...out.filter(e => e.jr === 'IN' ? lock < e.date.slice(0, 4) + '-12-31' : e.date > lock)];
  }
  return all.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.jr === 'AN' ? -1 : b.jr === 'AN' ? 1 : a.jr === 'IN' ? (b.jr === 'IN' ? 0 : 1) : b.jr === 'IN' ? -1 : 0));
}
// Part de TVA d'un service rendue due par ce règlement, au centime sur l'ensemble des règlements
function vatOnPay(S, E, iv, t, v, before) {
  if (E.regime !== 'reel' || !/^(sale|avoir)$/.test(iv.kind)) return []; const L = serviceVat(iv); if (!L.length) return []; const old = (S.journal || []).filter(e => e.src === iv.id); if (old.length && !old.some(e => e.lines.some(l => l.acc === '4458'))) return []; // déjà déclarée à la facture, avant cette règle
  const ttc = invTotals({ ...iv, pay: 'transfer' }, rules(S)).ttc, sg = iv.kind === 'avoir' ? 'out' : 'in', prev = Math.max(0, paysOf(S, iv).filter(x => before(x)).reduce((s, x) => s + dzd(x) * (x.type === sg ? 1 : -1), 0)), cur = Math.max(0, prev + v * (t.type === sg ? 1 : -1)), pt = (w, k) => r2(w * Math.min(1, k / ttc)), g = iv.kind === 'avoir' ? -1 : 1;
  return L.flatMap(x => { const d = r2(pt(x.t, cur) - pt(x.t, prev)), b = r2(pt(x.b, cur) - pt(x.b, prev)); return [{ acc: '4458', d: g * d }, { acc: '4457', c: g * d, r: x.r, b: g * b, sv: true }]; });
}
function exemptUntil(E, R) { return E.labelDate ? addDays(addMonths(E.labelDate, 12 * (+E.labelYears || R.startupYears)), -1) : ''; }
function fiscal(entries, y, E, R, deficits, asOf) {
  let p = 0, c = 0, non = 0, n = 0; // une année qui n'a que des lignes « d'avant » ne crée pas d'impôt minimum toute seule
  entries.forEach(e => { if (+e.date.slice(0, 4) !== y) return; if (!e.past) n++; e.lines.forEach(l => { if (l.acc[0] === '7') p += l.c - l.d; if (l.acc[0] === '6' && !l.acc.startsWith('69')) c += l.d - l.c; if (l.acc.startsWith('656') || l.nd) non += l.d - l.c; }); });
  const before = r2(p - c), adj = r2(before + non); let def = (deficits || []).filter(d => d.y >= y - 4), used = 0, base = adj;
  const next = def.map(d => ({ ...d }));
  if (base > 0) next.forEach(d => { const u = Math.min(d.v, base); d.v = r2(d.v - u); base = r2(base - u); used = r2(used + u); }); else if (base < 0) next.push({ y, v: -base });
  const until = exemptUntil(E, R), exempt = !!until && (asOf || y + '-12-31') <= until && (y + '-12-31') >= E.labelDate;
  const ibs = exempt || (!n && !(base > 0)) ? 0 : base > 0 ? Math.max(R.ibsMin, r2(base * (+E.ibsRate || 26) / 100)) : R.ibsMin;
  return { before, non, adj, used, base: Math.max(0, base), exempt, until, rate: +E.ibsRate || 26, ibs: E.regime === 'reel' ? ibs : 0, next: next.filter(d => d.v > 0) };
}
function assetList(S, eid, R) {
  const lives = (S.settings || {}).lives || {}, L = [], add = (id, date, label, acc, cost) => { const yrs = lives[id] || R['dur' + acc], z = S.txs.find(t => t.id === id) || S.invoices.find(v => v.id === id) || {}; if (yrs) L.push({ id, date, label, acc, cost, years: yrs, past: !!z.past }); };
  S.txs.forEach(t => { const acc = (CAT[t.cat] || {}).acc || ''; if (t.entity === eid && t.type === 'out' && !t.invoiceId && /^2/.test(acc)) add(t.id, t.date, t.label, acc, r2(dzd(t) - tvaOf(S, t))); });
  S.invoices.forEach(v => { const acc = (CAT[v.cat] || {}).acc || ''; if (v.entity === eid && v.kind === 'purchase' && /^2/.test(acc)) { const T = invTotals(v, R); add(v.id, v.date, v.party + ' ' + (v.no || ''), acc, ent(S, eid).regime === 'reel' ? T.ht : T.ttc); } });
  return L;
}
const depUpTo = (a, d) => d < a.date ? 0 : r2(Math.min(a.cost, a.cost / a.years * (days(a.date, d) + 1) / 365));

function sums(entries, y) { // par compte : ouverture, mouvements, clôture ; résultats antérieurs basculés en 11
  const m = {}, g = k => m[k] || (m[k] = { o: 0, d: 0, c: 0 });
  entries.forEach(e => { const yr = +e.date.slice(0, 4); if (yr > y) return; e.lines.forEach(l => { const v = l.d - l.c; if (yr < y) g(/^[67]/.test(l.acc) ? '11' : l.acc).o += v; else if (e.jr === 'AN') g(l.acc).o += v; else { g(l.acc).d += l.d; g(l.acc).c += l.c; } }); });
  for (const k in m) { m[k].o = r2(m[k].o); m[k].d = r2(m[k].d); m[k].c = r2(m[k].c); m[k].f = r2(m[k].o + m[k].d - m[k].c); } return m;
}
const accName = a => PLAN[a] || (/^512/.test(a) ? 'Banque' : /^517/.test(a) ? 'CCP' : /^53/.test(a) ? 'Caisse' : PLAN[a.slice(0, 3)] || PLAN[a.slice(0, 2)] || '');

function income(m) {
  const n = (...p) => r2(Object.keys(m).filter(k => p.some(x => k.startsWith(x))).reduce((s, k) => s + (m[k].c - m[k].d), 0));
  const ca = n('70'), ps = n('72'), pi = n('73'), sub = n('74'), prod = r2(ca + ps + pi + sub), ach = -n('60'), ser = -n('61', '62'), conso = r2(ach + ser), va = r2(prod - conso), per = -n('63'), imp = -n('64'), ebe = r2(va - per - imp);
  const ap = n('75'), ac = -n('65'), dot = -n('68'), rep = n('78'), ro = r2(ebe + ap - ac - dot + rep), pf = n('76'), cf = -n('66'), rf = r2(pf - cf), rai = r2(ro + rf), ibs = -n('69'), ext = r2(n('77') - -n('67')), net = r2(rai - ibs + ext);
  return { ca, ps, pi, sub, prod, ach, ser, conso, va, per, imp, ebe, ap, ac, dot, rep, ro, pf, cf, rf, rai, ibs, ext, net };
}
function balance(m) {
  const P = income(m), g = {}; // regroupe TVA ensemble, le reste par compte
  Object.keys(m).forEach(k => { if (/^[67]/.test(k)) return; const key = k.startsWith('445') ? '445' : k; g[key] = r2((g[key] || 0) + m[k].f); });
  const sel = (re, sign) => r2(Object.keys(g).filter(k => re.test(k)).reduce((s, k) => s + (sign === 0 ? g[k] : sign > 0 ? Math.max(0, g[k]) : Math.max(0, -g[k])), 0));
  const A = { ii: sel(/^20/, 0), ai: -sel(/^2(80|90)/, 0), ic: sel(/^2[1-5]/, 0), ac: -sel(/^28[1-9]|^29[1-58-9]|^2[89]$/, 0), fi: sel(/^2[67]|^29[67]/, 0), st: sel(/^3/, 0), cl: sel(/^41/, 1), im: sel(/^44/, 1), ad: sel(/^4[02356789]/, 1), tr: sel(/^5/, 1) };
  A.nc = r2(A.ii - A.ai + A.ic - A.ac + A.fi); A.co = r2(A.st + A.cl + A.im + A.ad + A.tr); A.tot = r2(A.nc + A.co);
  const L = { cap: -sel(/^10[1-4]|^10$/, 0), res: -sel(/^10[5-9]/, 0), ran: -sel(/^1[12]/, 0), net: P.net, sub: -sel(/^1[34]/, 0), emp: -sel(/^1[5-9]/, 0), fo: sel(/^40/, -1), im: sel(/^44/, -1), au: sel(/^4[1235-9]/, -1), tr: sel(/^5/, -1) };
  L.cp = r2(L.cap + L.res + L.ran + L.net); L.pnc = r2(L.sub + L.emp); L.pc = r2(L.fo + L.im + L.au + L.tr); L.tot = r2(L.cp + L.pnc + L.pc);
  return { A, L, P };
}
function cashflow(entries, y) {
  const F = { cli: 0, fou: 0, int: 0, ibs: 0, oth: 0, inv: 0, cap: 0, aso: 0, emp: 0, op: 0, open: 0 }, cash = l => /^5/.test(l.acc);
  entries.forEach(e => {
    const yr = +e.date.slice(0, 4), v = e.lines.filter(cash).reduce((s, l) => s + l.d - l.c, 0); if (yr > y || !v) return; if (yr < y || e.jr === 'AN') { F.open += v; return; }
    const o = e.lines.filter(l => !cash(l)), i2 = o.some(l => /^2/.test(l.acc)), sale = o.some(l => /^(70|411)/.test(l.acc));
    o.forEach(l => { const f = l.c - l.d, a = l.acc; F[/^2|^404/.test(a) || (i2 && /^445/.test(a)) ? 'inv' : /^(70|411)/.test(a) || (sale && /^4(45|47)/.test(a)) ? 'cli' : /^66/.test(a) ? 'int' : /^444|^695/.test(a) ? 'ibs' : /^10|^13/.test(a) ? 'cap' : /^455/.test(a) ? 'aso' : /^16/.test(a) ? 'emp' : /^(60|61|62|63|401|42|43|44566)/.test(a) ? 'fou' : 'oth'] += f; });
  });
  for (const k in F) F[k] = r2(F[k]); F.op = r2(F.cli + F.fou + F.int + F.ibs + F.oth); F.fin = r2(F.cap + F.aso + F.emp); F.var = r2(F.op + F.inv + F.fin); F.close = r2(F.open + F.var); return F;
}
function vatMonths(entries, y) { // TVA mois par mois avec report du crédit
  const mk = () => ({ ca: 0, by: {}, col: 0, dbs: 0, dim: 0, stamp: 0, wht: 0 }), M = {}; entries.forEach(e => { if (e.jr === 'AN' || e.jr === 'IN' || (e.jr === 'OD' && (e.lines.every(l => /^44[25]|^447|^471/.test(l.acc)) || e.lines.some(l => l.acc === '4455'))) || +e.date.slice(0, 4) > y) return; const k = e.date.slice(0, 7), m = M[k] || (M[k] = mk());
    e.lines.forEach(l => { const v = l.c - l.d; if (/^70/.test(l.acc) && !l.sv) m.ca += v; if (/^4457/.test(l.acc)) { if (l.sv || !e.lines.some(z => /^70/.test(z.acc))) m.ca += l.b || 0; m.col += v; const b = m.by[l.r || 0] || (m.by[l.r || 0] = { b: 0, t: 0 }); b.b += l.b || 0; b.t += v; } if (l.acc === '44566') m.dbs -= v; if (l.acc === '44562') m.dim -= v; if (/^447/.test(l.acc) && e.jr !== 'OD' && e.lines.some(z => /^(411|70)/.test(z.acc))) m.stamp += v; if (/^442/.test(l.acc) && v > 0) m.wht += v; }); });
  const ks = Object.keys(M).sort(), out = {}; let cr = 0; if (!ks.length) return out;
  for (let k = ks[0]; k <= y + '-12'; k = addMonths(k + '-01', 1).slice(0, 7)) { const m = M[k] || mk(), net = r2(m.col - m.dbs - m.dim - cr); out[k] = { ...m, ca: r2(m.ca), col: r2(m.col), ded: r2(m.dbs + m.dim), dbs: r2(m.dbs), dim: r2(m.dim), stamp: r2(m.stamp), wht: r2(m.wht), prev: cr, due: Math.max(0, net), credit: Math.max(0, -net) }; cr = Math.max(0, -net); }
  return out;
}
const ifuCa = (S, eid, y) => r2(S.txs.filter(t => t.entity === eid && t.type === 'in' && isSale(t.cat) && t.date.startsWith(String(y))).reduce((s, t) => s + dzd(t), 0) + (S.sets || []).filter(x => !x.voidAt && x.kind === 'net' && x.entity === eid && x.date.startsWith(String(y))).flatMap(x => x.parts).filter(p => p.t === 'inv' && (S.invoices.find(v => v.id === p.id) || {}).kind === 'sale').reduce((s, p) => s + +p.v, 0));
const ifuDue = (S, ca) => { const R = rules(S); return Math.max(R.ifuMin, r2(ca * R.ifuRate / 100)); };

// ---- Échéances ----
function deadlines(S, eid, y) {
  const E = ent(S, eid), R = rules(S), T = [], add = (code, date, title, form, amount, doc, why) => T.push({ key: eid + '~' + code + '~' + date, entity: eid, date, title, form, amount: amount == null ? null : r2(amount), doc, why });
  if (E.regime === 'reel') {
    const Lp = ledger(S, eid, y - 1 + '-12-31'), Ln = ledger(S, eid), Vp = vatMonths(Ln, y - 1), V = vatMonths(Ln, y), pi = r2(Lp.filter(e => e.jr === 'IN' && e.date.startsWith(String(y - 1))).flatMap(e => e.lines).filter(l => l.acc === '695').reduce((s, l) => s + l.d, 0)), ac = pi > R.ibsMin ? pi * 0.3 : 0;
    for (let m = 1; m <= 12; m++) { const pm = addMonths(`${y}-${pad(m)}-01`, -1).slice(0, 7), v = (m === 1 ? Vp : V)[pm], past = pm < iso(S.now || new Date()).slice(0, 7); add('g50', `${y}-${pad(m)}-20`, 'G50 ' + (/^[ao]/.test(MONTHS[+pm.slice(5) - 1]) ? 'd’' : 'de ') + MONTHS[+pm.slice(5) - 1] + ' ' + pm.slice(0, 4), 'G50', v ? v.due + v.stamp + v.wht : past ? 0 : null, 'g50:' + pm, 'TVA et droit de timbre du mois. À déposer même sans activité.'); }
    const free = exemptUntil(E, R); [['03-20', '1er'], ['06-20', '2e'], ['11-20', '3e']].forEach(([d, n]) => !(free && y + '-' + d <= free) && add('ibs', y + '-' + d, n + ' acompte IBS', 'G50', ac, 'bilan', "30 % de l'IBS de l'année précédente. Zéro si la société est exonérée."));
    add('liasse', y + '-04-30', `Bilan et liasse fiscale ${y - 1}`, 'G4 + liasse', null, 'bilan', "À faire viser par ton comptable. Obligatoire même si l'IBS est exonéré.");
    add('104', y + '-04-30', `État des clients ${y - 1}`, 'État 104', null, 'e104', 'Liste des clients professionnels avec leur NIF et leur RC.');
    if (!(free && y + '-05-20' <= free) || pi) add('solde', y + '-05-20', `Solde IBS ${y - 1}`, 'G50', pi ? Math.max(0, pi - ibsPaid(S, eid, y - 1)) : 0, 'bilan', 'Impôt dû moins les acomptes déjà payés.');
    add('ago', y + '-06-30', `Approbation des comptes ${y - 1}`, 'PV associé unique', null, 'bilan', 'Puis dépôt des comptes au CNRC dans le mois qui suit.');
    add('cnrc', y + '-07-31', `Dépôt des comptes sociaux ${y - 1}`, 'CNRC', null, 'bilan', 'Date à confirmer avec ton comptable.');
    if (E.casnos) add('casnos', y + '-06-30', `CASNOS du dirigeant ${y}`, 'CASNOS', R.casnosMin, '', '15 % de l’assiette. Montant affiché : le minimum annuel. Si tu cotises déjà comme auto-entrepreneur, vérifie laquelle des deux affiliations s’applique.');
    if (E.staff) add('das', y + '-01-30', `Déclaration annuelle des salaires ${y - 1}`, 'DAS CNAS', null, '', 'Seulement si la société a des salariés.');
  }
  if (E.regime === 'ifu') {
    const c0 = ifuCa(S, eid, y - 1), c1 = ifuCa(S, eid, y), du = ifuDue(S, c0);
    add('g12b', y + '-01-20', `Déclaration définitive IFU ${y - 1}`, 'G12 bis', null, 'ifu', `Chiffre d’affaires réellement encaissé en ${y - 1}.`);
    add('g12', y + '-06-30', `Déclaration prévisionnelle IFU ${y}`, 'G12', ifuDue(S, Math.max(c1, c0)) / 2, 'ifu', 'Première moitié en cas de paiement fractionné.');
    add('ifu2', y + '-09-15', 'IFU, 2e versement', 'G12', ifuDue(S, Math.max(c1, c0)) / 4, 'ifu', 'Un quart, seulement si tu paies en plusieurs fois.');
    add('ifu3', y + '-12-15', 'IFU, 3e versement', 'G12', ifuDue(S, Math.max(c1, c0)) / 4, 'ifu', 'Dernier quart, seulement si tu paies en plusieurs fois.');
    if (E.casnos !== false) add('casnos', y + '-06-30', `CASNOS auto-entrepreneur ${y}`, 'CASNOS', R.casnosAE, '', 'Option forfaitaire annuelle.');
  }
  return T.filter(t => !E.start || t.date >= E.start).map(t => { const k = S.tasks.find(x => x.id === t.key); return k ? { ...t, ...(k.date ? { date: k.date } : {}), done: !!k.done } : t; }).sort((a, b) => a.date < b.date ? -1 : 1);
}
const ibsPaid = (S, eid, y) => S.txs.filter(t => t.entity === eid && t.cat === 'cibs' && t.date.startsWith(String(y))).reduce((s, t) => s + dzd(t), 0);
function openTasks(S, horizon) { const today = iso(S.now || new Date()), y = +today.slice(0, 4), from = S.cfg.taxFrom || today; return (S.cfg.entities || []).filter(e => /reel|ifu/.test(e.regime)).flatMap(e => [...deadlines(S, e.id, y), ...deadlines(S, e.id, y + 1)]).filter(t => !t.done && t.date >= from && t.date <= addDays(today, horizon)).sort((a, b) => a.date < b.date ? -1 : 1); }

// ---- Prêts et avances ----
// Ce que la loi algérienne permet entre deux entités. Les textes sont rappelés à l'écran, l'avocat ou le comptable tranche.
function loanRule(S, from, to, linked) {
  const A = from ? ent(S, from) : null, B = ent(S, to), person = e => e && (e.regime === 'perso' || e.regime === 'ifu');
  if (!A) return { ok: true, kind: 'ext', name: 'Emprunt auprès d’une banque ou d’un tiers', acc: '164', why: 'Contrat de prêt signé. Un prêt reçu d’un particulier étranger à la société se fait relire avant signature.' };
  if (person(A) && person(B)) return { ok: false, kind: 'same', name: 'Ce n’est pas un prêt', why: 'L’auto-entrepreneur et toi êtes la même personne en droit. Fais un simple transfert : il n’y a ni convention ni intérêts.' };
  if (person(A) && B.regime === 'reel') return { ok: true, kind: 'cca', name: 'Avance en compte courant d’associé', acc: '455', why: 'Autorisée. C’est une convention entre la société et son associé : elle se signe, s’approuve par décision écrite et figure dans l’annexe des comptes.' };
  if (A.regime === 'reel' && person(B)) return { ok: false, kind: 'ban', name: 'Prêt interdit', why: 'L’article 628 du code de commerce interdit à une société par actions de prêter à ses dirigeants, sous peine de nullité absolue. Une SPASU en fait partie. Utilise plutôt un remboursement d’avance, un salaire déclaré ou un dividende après approbation des comptes.' };
  if (!linked) return { ok: false, kind: 'nolink', name: 'Lien de capital à prouver', why: 'Prêter est réservé aux banques. L’exception vise les sociétés d’un même groupe, quand l’une contrôle l’autre par le capital. Coche le lien de capital s’il existe et joins la preuve.' };
  return { ok: true, kind: 'group', name: 'Prêt entre sociétés du groupe', acc: '451', why: 'Autorisé grâce au lien de contrôle. Prévois une convention de trésorerie et un taux de marché : les prix entre sociétés liées sont contrôlés par le fisc.' };
}
const loan = (S, id) => (S.loans || []).find(l => l.id === id);
function loanState(S, l) { // argent réellement versé et rendu, d'après les opérations
  let given = 0, back = 0, int = 0; S.txs.forEach(t => { if (t.loanId !== l.id) return; const v = dzd(t); if (t.type === 'transfer') { if ((accById(S, t.accountId) || {}).entity === l.to) back += v; else given += v; } else if (t.cat === 'c661') int += v + (t.wht || 0); else if (!l.from) t.type === 'in' ? given += v : back += v; });
  const left = r2(given - back); return { given: r2(given), back: r2(back), int: r2(int), left, status: !given ? 'draft' : left <= 0.5 ? 'done' : 'active' };
}
function schedule(l, base) { // échéancier : capital constant, intérêts simples sur le reste dû
  const st = l.freq === 'quarter' ? 3 : l.freq === 'end' ? l.months : 1, n = Math.max(1, Math.ceil(l.months / st)), P = base || l.amount, part = Math.floor(P / n * 100) / 100, L = []; let left = P;
  for (let i = 1; i <= n; i++) { const cap = i === n ? r2(left) : part, it = r2(left * l.rate / 100 * st / 12); left = r2(left - cap); L.push({ n: i, date: addMonths(l.start, Math.min(l.months, i * st)), cap, int: it, tot: r2(cap + it), left }); } return L;
}
function loanDues(S, l) { const s = loanState(S, l); if (s.status !== 'active') return []; let paid = s.back; return schedule(l, s.given).map(x => { const k = Math.min(paid, x.cap); paid = r2(paid - k); const cap = r2(x.cap - k); return { ...x, cap, int: cap > 0 ? r2(x.int * cap / x.cap) : 0, loan: l }; }).filter(x => x.cap > 0); }
function interestOk(S, eid, t) { const E = ent(S, eid), l = loan(S, t.loanId); if (!l || !l.from || ent(S, l.from).regime === 'reel') return true; const held = (S.loans || []).filter(x => x.to === eid && x.from && ent(S, x.from).regime !== 'reel').reduce((s, x) => s + loanState(S, x).given, 0); return !!E.capitalPaid && held <= (+E.capital || 0) / 2; }
// Solde du compte courant : positif, la société te doit ; négatif, tu lui dois (interdit)
function associate(S, eid) { return r2(ledger(S, eid).reduce((s, e) => s + e.lines.reduce((q, l) => q + (l.acc === '455' ? l.c - l.d : 0), 0), 0)); }

// ---- Opérations répétées et prévision ----
const step = (d, f, n) => f === 'week' ? addDays(d, 7 * n) : addMonths(d, n * ({ month: 1, quarter: 3, year: 12 }[f] || 0));
function occurrences(p, to) { const L = []; for (let n = 0; n < 600; n++) { const d = p.freq === 'once' ? p.start : step(p.start, p.freq, n); if (d > to || (p.end && d > p.end)) break; if (!p.doneUntil || d > p.doneUntil) L.push(d); if (p.freq === 'once') break; } return L; }

// ---- Saisie en langage courant ----
const words = s => norm(s).split(/[^a-z0-9&-]+/).filter(Boolean);
function parseQuick(text, S, today) {
  const R = rules(S), raw = ' ' + text.trim() + ' '; let s = ' ' + norm(text) + ' ', date = today; const cut = re => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };
  let m;
  if (cut(/\bavant[- ]hier\b/)) date = addDays(today, -2); else if (cut(/\bhier\b/)) date = addDays(today, -1); else if (cut(/\baujourd ?hui\b/)) date = today;
  else if ((m = cut(/\b(?:le )?(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/)) && +m[2] <= 12 && +m[1] <= 31) { let y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : +today.slice(0, 4); date = `${y}-${pad(m[2])}-${pad(m[1])}`; if (!m[3] && date > today) date = `${y - 1}-${pad(m[2])}-${pad(m[1])}`; }
  else if ((m = cut(new RegExp('\\ble (\\d{1,2})(?: (' + MONTHS.map(norm).join('|') + '))?\\b(?! ?(?:da|dzd|k|mille|million|eur|€|\\d{3}))'))) && +m[1] <= 31 && +m[1] > 0) { const mi = m[2] ? MONTHS.map(norm).indexOf(m[2]) + 1 : +today.slice(5, 7); let d = `${today.slice(0, 5)}${pad(mi)}-${pad(m[1])}`; if (d > today) d = m[2] ? (+today.slice(0, 4) - 1) + d.slice(4) : addMonths(d, -1); date = d; }
  // Montant
  const re = /(\d{1,3}(?:[ .\u00a0\u202f]\d{3})+(?!\d)|\d+)(?:[.,](\d{1,2})(?!\d))?\s*(millions?|milles?|mille|k|m|da|dzd|dinars?|euros?|eur|€|dollars?|usd|\$)?(?![a-z0-9])/g;
  let best = null; for (const x of s.matchAll(re)) { let v = parseFloat(x[1].replace(/[^\d]/g, '') + (x[2] ? '.' + x[2] : '')), u = x[3] || '', mil = false, cur = ''; if (/^(k|mille)/.test(u)) v *= 1000; else if (/^m/.test(u)) { v *= R.million; mil = true; } else if (/^(eur|€)/.test(u)) cur = 'EUR'; else if (/^(doll|usd|\$)/.test(u)) cur = 'USD'; const sc = (u ? 1e12 : 0) + v; if (!best || sc > best.sc) best = { v: r2(v), mil, cur, sc, t: x[0] }; }
  if (best) s = s.replace(best.t, ' ');
  const W = words(s), has = (...l) => l.some(w => W.includes(w));
  // Comptes, dans l'ordre d'apparition
  const hits = S.accounts.map(a => { const al = [...words(a.name), ...(a.alias || '').split(/[ ,]+/).map(norm)].filter(w => w.length > 1 && !['compte', 'gummion', 'dinars', 'dinar', 'de', 'la', 'le', 'en'].includes(w)); const pos = al.map(w => W.indexOf(w)).filter(i => i >= 0); return { a, n: pos.length, p: Math.min(...pos, 999) }; }).filter(h => h.n).sort((x, y) => x.p - y.p || y.n - x.n);
  const cash = S.accounts.find(a => a.type === 'cash'); let type = 'out', uniq = [];
  hits.forEach(h => { const same = uniq.find(u => u.p === h.p); if (!same) uniq.push(h); else if (h.n > same.n || (h.n === same.n && best && best.cur && h.a.cur === best.cur)) uniq[uniq.indexOf(same)] = h; });
  let from = uniq[0] && uniq[0].a, to = uniq[1] && uniq[1].a;
  if (has('retrait', 'retire', 'retirer') && cash) { type = 'transfer'; if (!to) to = cash; if (from === to) from = undefined; }
  else if (has('depot', 'depose', 'deposer') && uniq.length && cash) { type = 'transfer'; if (!to) { to = from; from = cash; } }
  else if (from && to && has('transfert', 'transfere', 'virement', 'vire', 'vers', 'passe')) type = 'transfer';
  else if ((S.side === 'in' && !has('paye', 'achat', 'achete', 'depense')) || has('recu', 'recois', 'encaisse', 'encaissement', 'vendu', 'gagne', 'rentre') || (S.side !== 'out' && has('vente', 'ventes', 'entree', 'subvention', 'apport')) || /\bm ?a (paye|verse|vire|envoye|rembourse)|\bont paye|\ba paye\b|^\s*\+/.test(s)) type = 'in';
  const A = (S.cfg.activities || []).map(a => ({ a, n: [...words(a.name), ...(a.alias || '').split(/[ ,]+/).map(norm)].filter(w => w.length > 2 && !['guide', 'pour', 'des', 'frais', 'marque'].includes(w) && W.includes(w)).length })).filter(x => x.n).sort((x, y) => y.n - x.n)[0];
  const perso = has('perso', 'personnel', 'personnelle', 'maison', 'famille', 'maman');
  if (!from) from = S.accounts.find(a => best && best.cur && a.cur === best.cur) || (has('especes', 'espece', 'cash', 'liquide') && cash) || S.accounts.find(a => a.id === S.lastAccount) || S.accounts[0];
  const pe = (S.cfg.entities || []).find(e => e.regime === 'perso'); let entity = perso && pe ? pe.id : A ? A.a.entity : null;
  // Catégorie : l'historique d'abord, puis les mots-clés
  let cat = '', learned = false; const LW = W.filter(w => w.length > 2 && !/^(paye|achat|achete|recu|pour|avec|chez|dans|compte|les|des|une|client|vente|vendu)$/.test(w) && !hits.some(h => words(h.a.name).includes(w)));
  if (type !== 'transfer') {
    let top = 1; for (const t of S.txs) { if (t.type !== type || !t.cat || /^w/.test(t.cat)) continue; const w2 = words(t.label + ' ' + (t.party || '')), n = LW.filter(w => !MONTHS.some(m => norm(m) === w) && !/^(20\d\d|jour|mois|semaine|avance)$/.test(w) && w2.includes(w)).length; if (n > top || (n === 1 && top === 1 && !cat && LW.length <= 2)) { top = Math.max(n, 1.5); cat = t.cat; learned = true; if (!entity) entity = t.entity; } }
    if (!cat) { let bs = 0; CATS.forEach(c => { if (c.archived || c.dir !== type || (perso !== isPerso(c.id) && (perso || !c.kw.some(k => W.includes(k))))) return; const n = c.kw.filter(k => W.includes(k)).length * (perso === isPerso(c.id) ? 2 : 1); if (n > bs) { bs = n; cat = c.id; } }); }
    if (!entity && cat && isPerso(cat) && pe) entity = pe.id;
    if (!entity && cat && ent(S, (from || {}).entity).regime === 'perso') entity = ((S.cfg.entities || []).find(e => e.regime === 'reel') || {}).id; // charge pro payée d'un compte privé
    if (!entity) entity = (from && from.entity) || ((S.cfg.entities || [])[0] || {}).id;
    const isP = ent(S, entity).regime === 'perso'; if (cat && isP !== isPerso(cat)) cat = '';
    if (!cat) cat = isP ? (type === 'in' ? 'pin' : 'p9') : type === 'in' && has('vente', 'ventes', 'vendu', 'client') ? 'v701' : type === 'in' ? 'w471i' : 'w471o';
  }
  let label = raw; if (best) { const n = best.t.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); label = label.replace(new RegExp(n, 'i'), ' '); }
  label = label.replace(/\b(avant[- ]hier|hier|aujourd['’]?hui)\b/gi, ' ').replace(/\s+/g, ' ').trim(); label = label ? label[0].toUpperCase() + label.slice(1) : '';
  const mode = has('especes', 'cash', 'liquide', 'espece') || (from && from.type === 'cash') ? 'cash' : has('cheque') ? 'cheque' : has('edahabia', 'cib', 'carte') ? 'card' : has('baridimob', 'virement', 'vire') ? 'transfer' : from && from.type === 'cash' ? 'cash' : 'transfer';
  return { type, amount: best ? best.v : 0, million: !!(best && best.mil), date, accountId: from ? from.id : '', toId: type === 'transfer' ? (to ? to.id : '') : '', entity: type === 'transfer' ? ((from || {}).entity || '') : entity, activity: A && type !== 'transfer' ? A.a.id : '', cat, label, mode, learned, sure: type === 'transfer' ? !!(best && from && to) : !!(best && !/^w/.test(cat)) };
}
const isDup = (S, t) => whole(S).find(x => x.id !== t.id && x.type === t.type && x.accountId === t.accountId && Math.abs(x.amount - t.amount) < 0.01 && Math.abs(days(x.date, t.date)) <= 2);

function inWords(n) { // montant en lettres
  const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'], T = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];
  const b100 = (x, end) => { if (x < 20) return U[x]; const t = Math.floor(x / 10), base = t === 7 || t === 9 ? x - (t - 1) * 10 : x % 10; if (!base) return T[t] + (t === 8 && end ? 's' : ''); return T[t] + ((base === 1 || base === 11) && t < 8 ? ' et ' : '-') + U[base]; };
  const b1000 = (x, end) => { const c = Math.floor(x / 100), r = x % 100; return ((c ? (c > 1 ? U[c] + ' ' : '') + 'cent' + (c > 1 && !r && end ? 's' : '') : '') + (r ? (c ? ' ' : '') + b100(r, end) : '')) || ''; };
  const int = x => { if (!x) return 'zéro'; const p = []; [[1e9, 'milliard'], [1e6, 'million']].forEach(([v, w]) => { const q = Math.floor(x / v); if (q) { p.push(b1000(q, true) + ' ' + w + (q > 1 ? 's' : '')); x %= v; } }); const k = Math.floor(x / 1000); if (k) { p.push(k === 1 ? 'mille' : b1000(k, false) + ' mille'); x %= 1000; } if (x) p.push(b1000(x, true)); return p.join(' '); };
  const c = Math.round(n * 100), i = Math.floor(c / 100), ct = c % 100; return int(i) + (i >= 1e6 && i % 1e6 === 0 ? ' de' : '') + ' dinar' + (i > 1 ? 's' : '') + ' algérien' + (i > 1 ? 's' : '') + (ct ? ' et ' + int(ct) + ' centime' + (ct > 1 ? 's' : '') : '');
}

// Plus petit solde d'un compte à partir d'une date, si on y ajoute un mouvement
function lowAfter(S, k, from, delta, skip) { const a = accById(S, k); if (!a) return 0; const L = S.txs.filter(t => t.id !== skip && !t.past && (t.accountId === k || t.toId === k)).sort((x, y) => x.date < y.date ? -1 : 1), mv = t => t.accountId === k ? (t.type === 'in' ? t.amount : -t.amount) : t.toAmount ?? t.amount; let b = +a.opening || 0, low = null, i = 0; for (; i < L.length && L[i].date <= from; i++) b = r2(b + mv(L[i])); low = b; while (i < L.length) { const d = L[i].date; for (; i < L.length && L[i].date === d; i++) b = r2(b + mv(L[i])); low = Math.min(low, b); } return r2(low + delta); }
// Règles qui doivent rester vraies après chaque action, jour par jour. Rend ce qui s'est dégradé.
// fact : on constate ce qui s'est déjà passé à la banque. Refuser n'y changerait rien : on l'écrit, et l'alerte rouge le dit.
function broken(A, B, fact) {
  const nb = v => Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0') + ' DA', worse = (x, y) => y < -.009 && y < x - .009;
  for (const a of B.accounts) if (a.type === 'cash' && a.openingDate) { const o = accById(A, a.id), y = lowAfter(B, a.id, '', 0); if (worse(o && o.openingDate ? lowAfter(A, a.id, '', 0) : 0, y)) return `« ${a.name} » passerait sous zéro (${nb(y)} de trop). Vérifie les dépenses et les dates.`; }
  const run = (S, e) => { const L = ledger(S, e).filter(x => x.lines.some(l => l.acc === '455')); let b = 0, low = 0; for (let i = 0; i < L.length; i++) { b = r2(b + L[i].lines.reduce((s, l) => s + (l.acc === '455' ? l.c - l.d : 0), 0)); if (!L[i + 1] || L[i + 1].date !== L[i].date) low = Math.min(low, b); } return low; };
  if (!fact) for (const e of B.cfg.entities) if (e.regime === 'reel') { const y = run(B, e.id); if (worse(run(A, e.id), y)) return `À une date, tu devrais ${nb(y)} à ${e.name}. Une société par actions ne peut pas prêter à son dirigeant. Passe par un salaire, ou par un dividende après l’approbation des comptes.`; }
  for (const v of B.invoices) { if (!/^(sale|purchase|avoir)$/.test(v.kind)) continue; const T = S => { const w = S.invoices.find(x => x.id === v.id); if (!w) return 0; const t = invTotals(w, rules(S)).total; return w.kind === 'avoir' ? r2(t + invPaid(S, w.id)) : r2(t - invPaid({ ...S, invoices: S.invoices.filter(x => x.kind !== 'avoir') }, w.id)); }, y = T(B); if (y < -1 && y < T(A) - .009) return `La facture ${v.no} serait payée ${nb(y)} de trop.`; }
  for (const l of B.lends) { const y = lendState(B, l).left; if (worse((A.lends || []).some(x => x.id === l.id) ? lendState(A, l).left : 0, y)) return 'Tu rendrais plus que ce qui a été prêté.'; }
  return '';
}
// Reste dû d'un prêt simple, d'après les opérations réelles
function lendState(S, l) { let g = +l.past || 0, b = 0; const O = S.txs.filter(t => t.lendId === l.id).sort((x, y) => x.date < y.date ? -1 : 1); O.forEach(t => { const v = l.kind === 'own' ? (t.accountId === l.from ? t.amount : t.toAmount ?? t.amount) : t.amount, give = l.kind === 'own' ? t.accountId === l.from : (l.kind === 'out') === (t.type === 'out'); give ? g += v : b += v; }); b += setPaid(S, 'lend', l.id); return { given: r2(g), back: r2(b), left: r2(g - b), ops: O, date: l.pastDate || (O[0] || {}).date || '', done: g > 0 && g - b < .01 }; }
// Objectif : où j'en suis, et combien il faut par mois
function goalState(S, g) { const t = iso(S.now || new Date()); let v = 0; if (g.kind === 'save') v = r2((S.goalMoves || []).filter(m => m.goal === g.id).reduce((s, m) => s + m.amount, 0)); else if (g.kind === 'repay') { const l = (S.lends || []).find(x => x.id === g.lend); v = l ? lendState(S, l).back : 0; } else v = r2(S.txs.filter(x => x.type === 'in' && x.date >= g.start && (!g.due || x.date <= g.due) && x.entity === g.entity && !x.lendId && !x.loanId && !/^w/.test(x.cat || 'w') && !/^(101|106|455|164|131|467)$/.test((CAT[x.cat] || {}).acc || '') && (!g.node || x.splits.some(s => s.n === g.node))).reduce((s, x) => s + dzd(x) * (g.node ? x.splits.filter(s => s.n === g.node).reduce((a, s) => a + s.pct, 0) / 100 : 1), 0)); const left = Math.max(0, r2(g.amount - v)), n = g.due ? Math.max(0, days(t, g.due)) : null, months = n == null ? null : Math.max(1, Math.ceil(n / 30.4)), span = g.due ? Math.max(1, days(g.start, g.due)) : 0, plan = g.due ? r2(g.amount * Math.min(1, Math.max(0, days(g.start, t)) / span)) : 0; return { v, left, part: v / g.amount, months, days: n, per: months ? Math.ceil(left / months / 100) * 100 : null, late: g.due ? Math.max(0, r2(plan - v)) : 0, done: left <= 0 }; }
// Argent déjà mis de côté sur un compte
const setAside = (S, k) => r2((S.goals || []).filter(g => g.kind === 'save' && g.account === k && !g.archived && !g.doneAt).reduce((s, g) => s + goalState(S, g).v, 0));
export { whole, setPaid, broken, stampDue, valOf, lowAfter, lendState, goalState, setAside, DEFAULT_CATS, setCats, iso, D, addDays, addMonths, days, r2, norm, pad, MONTHS, CATS, CAT, isSale, isPerso, PLAN, RULES, rules, ent, act, accById, fxNow, dzd, stamp, invTotals, invPaid, balances, totalDzd, gl, tvaOf, ledger, fiscal, exemptUntil, assetList, depUpTo, sums, accName, income, balance, cashflow, vatMonths, ifuCa, ifuDue, deadlines, openTasks, loanRule, loan, loanState, schedule, loanDues, interestOk, associate, occurrences, invServiceVat, isService, parseQuick, isDup, inWords, step };
