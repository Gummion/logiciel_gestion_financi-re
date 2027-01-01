// Moteur Excel : une seule police, vraies dates, vrais totaux, listes filtrables, sommaire et contrôles.
// Un total devient une formule seulement si la formule donne exactement le chiffre de l'outil. Sinon le chiffre reste écrit tel quel.
import * as C from './core.js';
import LOGO from './logo-png.js';
const { r2 } = C;
export const INK = 'FF12141A', MUT = 'FF5F6773', LINE = 'FFE3E6EA', SOFT = 'FFF4F5F7', TOT = 'FFE6DFFB', RED = 'FFC02B1D', LINK = 'FF3B4CCA', OK = 'FFCDEFDD', MID = 'FFFFE9A8', BAD = 'FFFFD2C7';
export const NUM = '#,##0.00;-#,##0.00;"–"', NUMR = '#,##0.00;[Red]-#,##0.00;"–"', PCT = '0.0%', DAY = 'dd/mm/yyyy', MONTH = '[$-40C]mmmm yyyy', INT = '#,##0;-#,##0;"–"';
const FR = /^(\d\d)\/(\d\d)\/(\d{4})$/, PC = /^(-?[\d ]+(?:,\d+)?) ?%$/, NOSUM = /solde|cumul|taux|marge|part|cours|prix|valeur nette|unit|montant du compte/i, REDS = /solde|résultat|écart|reste/i;
export const font = (o = {}) => ({ name: 'Arial', size: 10, color: { argb: INK }, ...o }), fill = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } }), L = i => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
export const at = (sheet, cell) => `'${sheet.replace(/'/g, "''")}'!${cell}`;
export const xday = d => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) || 1));
export const fx = (formula, result) => ({ formula, result: typeof result === 'number' ? r2(result) : result });
export async function book() { const X = (await import('exceljs')).default, W = new X.Workbook(); W.creator = 'Gummion Finances'; W.created = new Date(); W.calcProperties.fullCalcOnLoad = true; return W; }
export const save = async W => new Blob([await W.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
const clean = s => s.replace(/[\\/*?:[\]]/g, ' ').replace(/\s+/g, ' ').trim();
function sheetName(W, n) { let k = clean(n); if (k.length > 28) { k = k.slice(0, 28); k = k.slice(0, Math.max(12, k.lastIndexOf(' '))); } let x = k, i = 2; while (W.worksheets.some(w => w.name.toLowerCase() === x.toLowerCase())) x = `${k.slice(0, 25)} ${i++}`; return x; }
const len = (v, f) => v == null ? 0 : typeof v === 'number' ? (f === PCT ? 7 : C.r2(v).toFixed(f === INT || f === '0' ? 0 : 2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').length) : v instanceof Date ? 10 : typeof v === 'object' ? len(v.result, f) : String(v).length;
// Page : A4, titres répétés, numéro de page, NIF et RC en pied
export function page(ws, { wide, head = 5, legal = '', right = '' }) {
  const e = s => String(s).replace(/&/g, '&&'); ws.pageSetup = { paperSize: 9, orientation: wide ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .4, right: .4, top: .5, bottom: .6, header: .2, footer: .3 }, ...(head ? { printTitlesRow: `${head}:${head}` } : {}) };
  ws.headerFooter = { oddFooter: `&L&"Arial"&8 ${e(legal).slice(0, 110)}&R&"Arial"&8 ${right ? e(right) + '  ' : ''}Page &P sur &N` };
}
const widthOf = (max, cap) => Math.min(cap, Math.max(9, max * 1.12 + 2)), lines = (v, w) => String(v ?? '').split('\n').reduce((n, s) => { let c = 0, k = 1; const m = Math.max(6, w - .5); s.split(' ').forEach(x => { if (c && c + 1 + x.length > m) { k += 1 + Math.floor(Math.max(0, x.length - 1) / m); c = x.length % m || x.length; } else { c += (c ? 1 : 0) + x.length; if (c > m) { k += Math.floor((c - 1) / m); c = c % m; } } }); return n + k; }, 0);
export const height = n => n < 2 ? 18 : 13.5 * n + 5;
function value(v, c) {
  if (v === '' || v == null) return [null]; if (typeof v === 'number') return [r2(v)]; const s = String(v); let m;
  if ((m = FR.exec(s))) return [new Date(Date.UTC(+m[3], m[2] - 1, +m[1])), DAY]; if (c[2] && (m = PC.exec(s))) return [+m[1].replace(/ /g, '').replace(',', '.') / 100, PCT]; if (c[2] && /^-?\d+$/.test(s)) return [+s, INT]; if (/^(compte|n°)$/i.test(c[0]) && /^\d{1,8}$/.test(s)) return [+s, '0']; return [s];
}
// Une expression « a+b-c » : valeur et formule. Rien d'autre que des additions et des soustractions.
function calc(expr, get) { let v = 0, f = '', ok = true; for (const [, sg, k] of expr.replace(/\s/g, '').matchAll(/([+-]?)([^+-]+)/g)) { const [a, x] = get(k); if (!a || (x != null && typeof x !== 'number')) ok = false; v += (sg === '-' ? -1 : 1) * (x || 0); f += (sg === '-' ? '-' : f ? '+' : '') + a; } return ok ? [r2(v), f] : [null]; }

/* ---- Une feuille à partir d'un document ---- */
export function sheet(W, d0, { name, home, stamp } = {}) {
  const d1 = d0.xl ? { ...d0, ...d0.xl } : d0, d = d1.rows.some(r => !r.st) ? d1 : { ...d1, rows: [] }, cols = d.cols, n = cols.length, H = 5, N = sheetName(W, name || d.short || d.title), ws = W.addWorksheet(N, { views: [{ state: 'frozen', ySplit: H, xSplit: 0, showGridLines: false }] });
  ws.properties.defaultRowHeight = 18;
  const put = (a, v, o = {}) => { const c = ws.getCell(a); c.value = v; c.font = font(o.font); if (o.fill) c.fill = fill(o.fill); c.alignment = { vertical: 'middle', ...o.al }; if (o.fmt) c.numFmt = o.fmt; return c; };
  put('A1', d.mark ? `${d.title} · ${d.mark}` : d.title, { font: { size: 16, bold: true } }); ws.getRow(1).height = 26; put('A2', [d.entity, d.sub, d.prov && 'Provisoire, non validé'].filter(Boolean).join(' · '), { font: { color: { argb: MUT } } });
  if (home) put('A3', { text: '← ' + home, hyperlink: '#' + at(home, 'A1') }, { font: { size: 9, color: { argb: LINK }, underline: true } }); put(home ? 'C3' : 'A3', [d.cur, stamp].filter(Boolean).join(' · '), { font: { size: 9, color: { argb: MUT } } });
  cols.forEach((c, i) => { const x = ws.getCell(H, i + 1); x.value = c[0] || ' '; x.font = font({ bold: true, color: { argb: 'FFFFFFFF' } }); x.fill = fill(INK); x.alignment = { horizontal: c[2] ? 'right' : 'left', indent: c[2] || (i && cols[i - 1][2]) ? 1 : 0, vertical: 'middle', wrapText: true }; });
  const rows = d.rows, F = H + 1, V = rows.map(r => cols.map((c, i) => value(r.cells[i], c))), key = {}; rows.forEach((r, k) => { if (r.key) key[r.key] = k; });
  let last = rows.length; while (last > 0 && rows[last - 1].st) last--; let first = 0; while (first < last && rows[first].st) first++;
  const plain = rows.slice(first, last).every(r => !r.st), list = d.list ?? (plain && last - first > 7 && n > 3), cell = (k, i) => L(i) + (F + k), val = (k, i) => V[k][i][0];
  const range = (a, b, i) => `${L(i)}${F + a}:${L(i)}${F + b}`, sumOf = (a, b, i, st) => { let s = 0, m = 0; for (let k = a; k <= b; k++) if ((!st && !rows[k].st) || (st && rows[k].st === st)) { const x = val(k, i); if (typeof x === 'number') { s += x; m++; } } return m ? r2(s) : null; };
  const auto = (k, i, x) => { // quelle somme donne ce total ?
    const r = rows[k]; if (d.nest && NOSUM.test(cols[i][0])) return null; if (!x && rows.slice(0, k).some((z, q) => z.st && val(q, i))) return null; let a = k; while (a > 0 && !rows[a - 1].st) a--; const same = v => v != null && Math.abs(v - x) < .005;
    if (d.nest) { if (r.st === 'sub' && a < k && same(sumOf(a, k - 1, i))) return `SUBTOTAL(9,${range(a, k - 1, i)})`; if (r.st === 'total' && same(sumOf(0, k - 1, i))) return `SUBTOTAL(9,${range(0, k - 1, i)})`; return null; }
    if (a < k && same(sumOf(a, k - 1, i))) return `SUM(${range(a, k - 1, i)})`; if (k > first && plain && last > first && same(sumOf(first, last - 1, i))) return `SUM(${range(first, last - 1, i)})`;
    const subs = []; for (let q = 0; q < k; q++) if (rows[q].st === 'sub' && typeof val(q, i) === 'number') subs.push(q); if (subs.length > 1 && same(r2(subs.reduce((s, q) => s + val(q, i), 0)))) return subs.map(q => cell(q, i)).join('+'); return null;
  };
  rows.forEach((r, k) => {
    const R = ws.getRow(F + k); let hi = 1; cols.forEach((c, i) => {
      const x = R.getCell(i + 1), [v, f0] = V[k][i], isN = typeof v === 'number'; let out = v, f = f0 || (c[2] && isN ? (c[3] || (REDS.test(c[0]) || r.st === 'total' ? NUMR : NUM)) : null);
      if (isN && f !== PCT && f !== '0') { let e = null; const cf = r.cf && r.cf[i], row = d.rowf && d.rowf[i]; if (cf) e = calc(cf, q => { const [a, b] = q.split('@'), z = key[b]; return z == null ? [null] : [cell(z, +a), val(z, +a)]; }); else if (r.f) e = calc(r.f, q => key[q] == null ? [null] : [cell(key[q], i), val(key[q], i)]); else if (row && r.st !== 'head') e = calc(row, q => [cell(k, +q), val(k, +q)]); if (e && e[0] != null && Math.abs(e[0] - v) < .005) out = fx(e[1], v); else if (r.st && r.st !== 'head') { const s = auto(k, i, v); if (s) out = fx(s, v); } }
      if (out !== null) x.value = out; const txt = typeof v === 'string'; x.font = font({ ...(r.st ? { bold: true } : {}), ...(c[2] && txt ? { italic: !r.st, color: { argb: MUT } } : {}) }); if (f) x.numFmt = f; x.alignment = { vertical: 'middle', horizontal: c[2] ? 'right' : 'left', indent: c[2] || (i && cols[i - 1][2]) ? 1 : 0, wrapText: txt && !r.st };
      if (r.st) x.fill = fill(r.st === 'total' ? TOT : SOFT); x.border = r.st === 'total' || r.st === 'sub' ? { top: { style: 'thin', color: { argb: 'FF9AA1AB' } } } : { bottom: { style: 'hair', color: { argb: LINE } } };
      if (txt && /^(preuve|état|résultat)$/i.test(c[0])) { const g = /^(prouvé|en règle|juste)$/i.test(v) ? OK : /^(expliqué|prouvé en partie|à vérifier|pas encore)/i.test(v) ? MID : /^(à expliquer|sans preuve|en retard|écart)/i.test(v) ? BAD : ''; if (g) x.fill = fill(g); }
    }); R.height = 18;
  });
  const W0 = cols.map((c, i) => { let m = c[0].length + (list ? 3 : 0), num = c[2]; rows.forEach((r, k) => { if (r.st === 'head' && i === 0) return; m = Math.max(m, len(val(k, i), V[k][i][1])); }); const cap = num ? 24 : Math.max(26, Math.min(n < 4 ? 80 : 50, c[1] * 1.3)), w = Math.max(widthOf(m + (num ? 1 : 0), cap), rows.length && rows.every((r, k) => val(k, i) == null) && c[1] > 25 ? c[1] : 0); ws.getColumn(i + 1).width = (d.w || {})[i] || Math.max(w, i === 0 && list ? 13 : 9); return ws.getColumn(i + 1).width; });
  rows.forEach((r, k) => { let h = 1; if (!r.st) cols.forEach((c, i) => { const v = val(k, i); if (typeof v === 'string') h = Math.max(h, lines(v, W0[i])); }); ws.getRow(F + k).height = height(h); });
  ws.getRow(H).height = Math.max(24, height(Math.max(...cols.map((c, i) => lines(c[0], W0[i] - (list ? 3 : 0))))));
  const wsum = W0.reduce((s, w) => s + w, 0), tr = last < rows.length ? rows.length - 1 : -1, sums = cols.map((c, i) => { if (!list || !c[2] || NOSUM.test(c[0])) return false; const s = sumOf(first, last - 1, i); return s != null && V.slice(first, last).every(x => x[i][1] !== PCT); });
  if (list && last > first) { ws.autoFilter = { from: { row: H, column: 1 }, to: { row: F + last - 1, column: n } }; if (sums.some(Boolean)) { put('A4', 'Total affiché', { font: { bold: true, size: 9, color: { argb: MUT } } }); sums.forEach((s, i) => { if (s) put(L(i) + '4', fx(`SUBTOTAL(109,${range(d.nest ? 0 : first, (d.nest ? rows.length : last) - 1, i)})`, sumOf(first, last - 1, i)), { font: { bold: true }, fmt: NUM, al: { horizontal: 'right', indent: 1 } }); }); } }
  ws.getRow(4).height = list ? 20 : 8; if (W0[0] <= 14 && n > 6) ws.views = [{ state: 'frozen', ySplit: H, xSplit: 1, showGridLines: false }];
  let q = F + rows.length + 1; if (!rows.length) { put('A' + F, d.blocked ? 'Ce document n’est pas donné tant que ces points ne sont pas réglés.' : d.empty || 'Rien à montrer pour cette période.', { font: { italic: true, color: { argb: MUT } } }); q++; }
  const wrapTo = Math.max(60, Math.min(150, wsum * .95)); [d.warn, ...(d.notes || [])].filter(Boolean).forEach((t, z) => { let s = ''; const out = []; t.split(' ').forEach(w => { if ((s + ' ' + w).length > wrapTo) { out.push(s); s = w; } else s = s ? s + ' ' + w : w; }); out.push(s); out.forEach(x => { put('A' + q, x, { font: { size: 9, italic: !(d.warn && !z), bold: !!(d.warn && !z), color: { argb: d.warn && !z ? RED : MUT } } }); ws.getRow(q).height = 14; q++; }); q++; });
  page(ws, { wide: d.wide || wsum > 105, legal: [d.entity, d.legal].filter(Boolean).join(' · '), right: stamp }); if (d.print) ws.pageSetup.printArea = `A$1:${L(d.print - 1)}$${F + rows.length + 1}`;
  return { ws, name: N, d, top: F, first: F + first, last: F + last - 1, total: tr < 0 ? null : F + tr, ref: (k, i) => { const z = k === 'total' ? tr : key[k]; return z == null || z < 0 ? null : [at(N, cell(z, i)), val(z, i)]; }, col: i => at(N, `$${L(i)}$${F}:$${L(i)}$${F + Math.max(0, rows.length - 1)}`) };
}
export function logo(W, ws, w = 150) { try { const id = W.addImage({ base64: LOGO, extension: 'png' }); ws.addImage(id, { tl: { col: 0.05, row: 0.15 }, ext: { width: w, height: Math.round(w * 128 / 804) } }); } catch (e) { console.error(e); } }

/* ---- Sommaire : ce qu'il y a dedans, et est-ce que ça tombe juste ? ---- */
function cover(W, ws, M, o) {
  const T = o.cover, put = (a, v, f = {}) => { const c = ws.getCell(a); c.value = v; c.font = font(f.font); c.alignment = { vertical: 'middle', ...f.al }; if (f.fmt) c.numFmt = f.fmt; if (f.fill) c.fill = fill(f.fill); return c; };
  [28, 46, 18, 16, 14].forEach((w, i) => ws.getColumn(i + 1).width = w); logo(W, ws); ws.getRow(1).height = 34; put('A2', T.title, { font: { size: 16, bold: true } }); ws.getRow(2).height = 28; put('A3', T.sub, { font: { color: { argb: MUT } } }); put('A4', T.state, { font: { bold: true, color: { argb: RED } } }); put('A5', o.stamp, { font: { size: 9, color: { argb: MUT } } });
  let r = 7; const heads = (L0) => { L0.forEach((t, i) => { const c = ws.getCell(r, i + 1); c.value = t; c.font = font({ bold: true, color: { argb: 'FFFFFFFF' } }); c.fill = fill(INK); c.alignment = { vertical: 'middle', horizontal: i > 1 ? 'right' : 'left' }; }); ws.getRow(r).height = 24; r++; }, rule = () => { for (let i = 1; i < 6; i++) ws.getCell(r, i).border = { bottom: { style: 'hair', color: { argb: LINE } } }; };
  heads(['Feuille', 'Contenu', '', '', '']); M.forEach(m => { put('A' + r, { text: m.name, hyperlink: '#' + at(m.name, 'A1') }, { font: { color: { argb: LINK }, underline: true, bold: true } }); put('B' + r, m.d.say || m.d.title); rule(); ws.getRow(r).height = 18; r++; });
  if ((o.none || []).length) { const t = 'Rien à montrer : ' + o.none.join(', ') + '.'; r++; let s = ''; t.split(' ').concat(null).forEach(w => { if (w === null || (s + ' ' + w).length > 105) { put('A' + r, s, { font: { size: 9, italic: true, color: { argb: MUT } } }); r++; s = w || ''; } else s = s ? s + ' ' + w : w; }); }
  const K = (T.controls || []).map(c => { const g = x => typeof x === 'number' ? [String(x), x, 1] : x ? [...x] : null, a = g(c.a), b = g(c.b); return a && b && typeof a[1] === 'number' && typeof b[1] === 'number' ? { ...c, a, b } : null; }).filter(Boolean);
  if (K.length) { r++; heads(['Contrôle', 'Ce qu’on compare', 'Premier', 'Second', 'Écart']); K.forEach(c => { put('A' + r, c.t, { font: { bold: true }, al: { wrapText: true } }); put('B' + r, c.say, { al: { wrapText: true } }); [['C', c.a], ['D', c.b]].forEach(([k, x]) => put(k + r, x[2] ? x[1] : fx(x[0], x[1]), { fmt: NUM, al: { horizontal: 'right' } })); put('E' + r, fx(`ROUND(C${r}-D${r},2)`, r2(c.a[1] - c.b[1])), { fmt: '"Écart" #,##0.00;"Écart" -#,##0.00;"Juste"', font: { bold: true }, al: { horizontal: 'right' }, fill: Math.abs(c.a[1] - c.b[1]) < .005 ? OK : BAD }); rule(); ws.getRow(r).height = height(Math.max(lines(c.say, 46), lines(c.t, 27))); ws.addConditionalFormatting({ ref: 'E' + r, rules: [{ type: 'expression', priority: 1, formulae: [`E${r}<>0`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: BAD } } } }] }); r++; }); }
  if ((T.watch || []).length) { r++; heads(['À regarder', '', '', '', '']); T.watch.forEach(([t, v]) => { put('A' + r, t, { al: { wrapText: false } }); if (v != null) put('C' + r, v, { fmt: NUM, font: { bold: true }, al: { horizontal: 'right' } }); rule(); ws.getRow(r).height = 18; r++; }); }
  r++; (T.notes || []).forEach(t => { let s = ''; t.split(' ').concat(null).forEach(w => { if (w === null || (s + ' ' + w).length > 115) { put('A' + r, s, { font: { size: 9, italic: true, color: { argb: MUT } } }); r++; s = w || ''; } else s = s ? s + ' ' + w : w; }); });
  page(ws, { head: 0, legal: T.legal, right: o.stamp }); ws.pageSetup.fitToHeight = 1; ws.views = [{ showGridLines: false }];
}
export async function xlsx(docs, o = {}) {
  const W = await book(), now = new Date(), stamp = 'Fichier du ' + C.iso(now).split('-').reverse().join('/'), T = docs.cover || o.cover || (docs.length > 1 ? { title: docs.title || docs[0].entity, sub: docs[0].sub, state: 'Provisoire, à faire vérifier par un comptable', legal: docs[0].legal } : null);
  if (!T) { sheet(W, docs[0], { stamp }); return save(W); }
  const some = docs.filter(d => d.rows.some(r => !r.st) || docs.length < 3), none = docs.filter(d => !some.includes(d)).map(d => d.title), ws = W.addWorksheet('Sommaire'), M = some.map((d, i) => sheet(W, d, { name: `${i + 1} ${d.short || d.title}`, home: 'Sommaire', stamp })), by = Object.fromEntries(M.map(m => [m.d.k, m]));
  cover(W, ws, M, { cover: { ...T, controls: T.controls ? T.controls((k, r, i) => by[k] ? by[k].ref(r, i) : null, by) : [] }, none, stamp }); return save(W);
}
