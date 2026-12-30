import * as C from '../lib/core.js';import { projectStats, budgetActual, canPay, reserved } from '../lib/projects.js';import { forecast, openDues } from '../lib/future.js';import assert from 'node:assert';
const S={now:new Date(2027,10,15),cfg:{taxFrom:'2027-01-01',entities:[{id:'co',name:'Gummion',regime:'reel',ibsRate:19,capital:100000,casnos:true},{id:'ae',name:'AE',regime:'ifu'},{id:'me',name:'Perso',regime:'perso'}],activities:[{id:'gum',name:'Gummion',entity:'co'},{id:'wg',name:'DZ White G',alias:'whiteg',entity:'co'},{id:'mm',name:'Mentimed',entity:'ae'},{id:'gd',name:'Guide marque parapharmaceutique',alias:'parapharma ebook',entity:'co'}]},
accounts:[{id:'ccp',name:'CCP',type:'ccp',cur:'DZD',entity:'me',opening:50000,openingDate:'2026-06-01'},{id:'bna',name:'BNA Gummion',type:'bank',cur:'DZD',entity:'co',opening:1000000,openingDate:'2026-06-01'},{id:'sgd',name:'Société Générale dinars',alias:'sg sga',type:'bank',cur:'DZD',entity:'me',opening:0},{id:'sge',name:'Société Générale devises',alias:'sg sga euro',type:'bank',cur:'EUR',entity:'co',opening:1000,openingRate:150,openingDate:'2026-06-01'},{id:'cash',name:'Caisse espèces',alias:'cash',type:'cash',cur:'DZD',entity:'co',opening:0}],
txs:[],invoices:[],ods:[],closings:[{id:'x',entity:'co',year:2026,s30:0,s31:40000,s35:10000}],plans:[],tasks:[]};
let n=0;const T=o=>S.txs.push({id:'t'+ ++n,label:'x',...o});
T({type:'out',date:'2026-07-02',amount:119000,accountId:'bna',entity:'co',cat:'c601',tvaRate:19,bill:true,mode:'transfer',label:'Pectine fournisseur'});
T({type:'out',date:'2026-07-03',amount:238000,accountId:'cash',entity:'co',cat:'c601',tvaRate:19,bill:true,mode:'cash'});
T({type:'transfer',date:'2026-07-01',amount:300000,accountId:'bna',toId:'cash',entity:'co'});
T({type:'out',date:'2026-08-01',amount:595000,accountId:'bna',entity:'co',cat:'i215',tvaRate:19,bill:true});
T({type:'out',date:'2026-08-10',amount:4500,accountId:'ccp',entity:'co',activity:'wg',cat:'c623',label:'Pub facebook'});
T({type:'out',date:'2026-08-12',amount:7000,accountId:'bna',entity:'me',cat:'p1',label:'Courses'});
T({type:'out',date:'2026-09-01',amount:200,rate:151,accountId:'sge',entity:'co',cat:'c618',label:'Abonnement'});
T({type:'transfer',date:'2026-09-02',amount:100,rate:150,accountId:'sge',toId:'bna',toAmount:15000,entity:'co'});
S.invoices.push({id:'i1',kind:'sale',no:'F1',date:'2026-10-01',entity:'co',cat:'v701',party:'Pharm A',pay:'cash',lines:[{d:'g',q:1000,p:500,t:19}]},{id:'i2',kind:'purchase',no:'A1',date:'2027-02-01',entity:'co',cat:'c602',party:'Pack',pay:'transfer',lines:[{q:1,p:10000,t:19}]},{id:'i3',kind:'avoir',no:'AV1',date:'2026-11-01',entity:'co',cat:'v701',party:'Pharm A',lines:[{q:10,p:500,t:19}]});
T({type:'in',date:'2026-10-05',amount:300000,accountId:'cash',entity:'co',cat:'v701',invoiceId:'i1'});
T({type:'in',date:'2027-03-05',amount:1190000,accountId:'bna',entity:'co',cat:'v706',tvaRate:19,bill:true});
T({type:'out',date:'2027-04-05',amount:20000,accountId:'bna',entity:'co',cat:'c656'});
T({type:'in',date:'2027-04-05',amount:3000000,accountId:'ccp',entity:'ae',cat:'v706'});
S.ods.push({id:'o1',entity:'co',date:'2026-12-31',label:'paie',lines:[{acc:'631',d:50000},{acc:'421',c:50000}]});
S.locks={};S.journal=[];S.nodes=[{id:'pj',name:'Livre',entity:'co',kind:'project',price:2500,target:200,unitCost:0,parent:''},{id:'sp',name:'Tome 2',entity:'co',kind:'project',parent:'pj'}];S.budgets=[{id:'b1',node:'pj',cat:'c601',dir:'out',period:'total',amount:300000}];S.obligations=[];S.waiting=[];
for(const up of ['2026-09-30','2026-12-31','2027-11-15','2027-12-31']){const L=C.ledger(S,'co',up);L.forEach(e=>{const d=e.lines.reduce((s,l)=>s+l.d-l.c,0);assert(Math.abs(d)<0.02,JSON.stringify(e))});const y=+up.slice(0,4),m=C.sums(L,y),B=C.balance(m),F=C.cashflow(L,y);console.log(up,B.A.tot,B.L.tot,B.P.ca,B.P.net,'tft',F.open,F.var,F.close,'tr',B.A.tr-B.L.tr);assert(Math.abs(B.A.tot-B.L.tot)<0.05);assert(Math.abs(F.close-(B.A.tr-B.L.tr))<0.05);}
const L=C.ledger(S,'co','2027-12-31');const V=C.vatMonths(L,2027);console.log(V['2026-07'],V['2026-08'].credit,V['2026-10'],V['2027-03']);
assert.equal(V['2026-07'].ded,19000);assert.equal(V['2026-08'].ded,95000);
// dépôt cash 238000>100000 : pas de TVA récupérée
S.cfg.entities[0].labelDate='2026-01-15';let L2=C.ledger(S,'co','2027-12-31');assert(!L2.some(e=>e.lines.some(l=>l.acc==='695')));delete S.cfg.entities[0].labelDate;
const b=C.balances(S);console.log(b);assert.equal(b.bna,1000000-119000-300000-595000-7000+15000+1190000-20000);assert.equal(b.sge,700);
assert.equal(C.stamp(300,C.RULES),0);assert.equal(C.stamp(20000,C.RULES),200);assert.equal(C.stamp(50000,C.RULES),750);assert.equal(C.stamp(595000,C.RULES),10000);
for(const [x,w] of [[71,'soixante et onze'],[80,'quatre-vingts'],[81,'quatre-vingt-un'],[91,'quatre-vingt-onze'],[200,'deux cents'],[1234,'mille deux cent trente-quatre'],[80000,'quatre-vingt mille'],[2000000,'deux millions de']]) {const g=C.inWords(x);assert(g.startsWith(w),g)}
const q=(t)=>{const r=C.parseQuick(t,S,'2027-11-15');console.log(t,'=>',r.type,r.amount,r.date,r.accountId,r.toId,r.entity,r.activity,r.cat,r.label,r.mode,r.sure);return r};
let r=q('payé 4500 pub facebook whiteg ccp hier');assert(r.amount==4500&&r.activity=='wg'&&r.cat=='c623'&&r.accountId=='ccp'&&r.date=='2027-11-14');
r=q('reçu 35 000 DA vente guide parapharma sur bna');assert(r.type=='in'&&r.amount==35000&&r.accountId=='bna'&&r.activity=='gd');
r=q('retrait 20 000 bna');assert(r.type=='transfer'&&r.accountId=='bna'&&r.toId=='cash'&&r.amount==20000);
r=q('transfert 50k de bna vers ccp');assert(r.type=='transfer'&&r.accountId=='bna'&&r.toId=='ccp'&&r.amount==50000);
r=q('acheté 2 millions de pectine');assert(r.amount==2000000&&r.million&&r.cat=='c601');
r=q('payé 120€ hébergement');assert(r.accountId=='sge'&&r.amount==120&&r.cat=='c618');
r=q('loyer 45000 le 5');assert(r.date=='2027-11-05'&&r.amount==45000&&r.cat=='c613');
r=q('courses maison 3200 cash');assert(r.entity=='me'&&r.accountId=='cash');
r=q('taxi 800 12/10');assert(r.date=='2027-10-12'&&r.amount==800);
r=q('yassine m\'a payé 15000');assert(r.type=='in');
r=q('1,5 million machine');assert(r.amount==1500000&&r.cat=='i215');
r=q('dépôt 30000 sur ccp');assert(r.type=='transfer'&&r.accountId=='cash'&&r.toId=='ccp');
r=q('salaire ouvrier 25.000 bna');assert(r.amount==25000&&r.cat=='c631');
S.plans.push({id:'p',label:'Loyer',dir:'out',amount:45000,accountId:'bna',entity:'co',cat:'c613',freq:'month',start:'2027-10-31',doneUntil:'2027-10-31'});
const f=forecast(S,6);console.log(f.start,f.rows.map(x=>[x.k,x.in,x.out,x.bal]));assert(f.rows[0].items.some(i=>i.label=='Loyer'));
console.log(C.openTasks(S,120).map(t=>t.date+' '+t.title+' '+t.amount).join('\n'));
console.log('TOUT OK');
// Projets : partage, seuil, budget
S.txs.push({id:'x1',type:'out',date:'2027-05-01',amount:210000,rate:1,accountId:'bna',entity:'co',cat:'c601',label:'Impression',splits:[{n:'pj',pct:60},{n:'sp',pct:40}]},{id:'x2',type:'in',date:'2027-05-02',amount:350000,rate:1,accountId:'bna',entity:'co',cat:'v706',units:140,label:'Ventes',splits:[{n:'pj',pct:100}]});
const p=projectStats(S,'pj');assert.equal(p.out,210000);assert.equal(p.in,350000);assert.equal(p.profit,140000);assert.equal(p.even,120);assert.equal(p.units,140);assert.equal(p.minPrice,1500);assert.equal(p.left,90000);
assert.equal(projectStats(S,'sp').out,84000);assert.equal(budgetActual(S,{node:'sp',dir:'out',period:'2027-05',cat:''}),84000);
// Période validée : figée même si l'opération change ensuite
const A0=C.ledger(S,'co','2026-12-31').map((e,i)=>({...e,seq:i+1,entity:'co'}));S.journal=A0;S.locks={co:'2026-12-31'};const t0=C.balance(C.sums(C.ledger(S,'co','2027-11-15'),2026)).A.tot;S.txs[0].amount=1;assert.equal(C.balance(C.sums(C.ledger(S,'co','2027-11-15'),2026)).A.tot,t0);
const B2=C.balance(C.sums(C.ledger(S,'co','2027-11-15'),2027));assert(Math.abs(B2.A.tot-B2.L.tot)<.05);
console.log('PROJETS OK');
