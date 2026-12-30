'use client';
import { createContext, useContext, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import * as C from '@/lib/core';
export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
export const grp = v => Math.abs(v).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0');
export const n0 = v => { v = C.r2(v || 0); const i = Math.trunc(Math.abs(v)), d = Math.round((Math.abs(v) - i) * 100); return (v < 0 ? '−' : '') + grp(i) + (d ? ',' + C.pad(d) : ''); };
export const sym = c => !c || c === 'DZD' ? 'DA' : c === 'EUR' ? '€' : '$';
export const da = (v, c) => n0(v) + '\u00a0' + sym(c), round = v => da(Math.round(v));
export const fd = d => d ? d.split('-').reverse().join('/') : '';
export const MS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const day = d => { const t = C.iso(new Date()); return d === t ? 'Aujourd’hui' : d === C.addDays(t, -1) ? 'Hier' : `${+d.slice(8)} ${MS[+d.slice(5, 7) - 1]}${d.slice(0, 4) === t.slice(0, 4) ? '' : ' ' + d.slice(0, 4)}`; };
export const today = () => C.iso(new Date());
export const uid = () => crypto.randomUUID().slice(0, 13);
export const toNum = v => { const x = parseFloat(String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
export const COLORS = ['coral', 'blue', 'yellow', 'mint', 'lilac', 'pink'];
export const STATUS = { idea: 'Idée', active: 'En cours', paused: 'En pause', done: 'Terminé' };
export const FREQ = { once: 'Une fois', week: 'Chaque semaine', month: 'Chaque mois', quarter: 'Chaque trimestre', year: 'Chaque année' };
export const Field = ({ label, children }) => <label className="f">{label}{children}</label>;
export const Check = ({ on, set, children }) => <label className="c"><input type="checkbox" checked={!!on} onChange={e => set(e.target.checked)} />{children}</label>;
export function Sheet({ title, close, children, foot, onSubmit, err, say, side, wide }) {
  const r = useRef(null); useEffect(() => { const d = r.current; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={r} className={side ? 'dside' : wide ? 'dwide' : undefined} onCancel={e => { e.preventDefault(); close(); }} aria-label={title}><form className="sheet" noValidate onSubmit={e => { e.preventDefault(); onSubmit && onSubmit(); }}><div className="top"><h2>{title}</h2><button type="button" className="ico" onClick={close} aria-label="Fermer"><X size={20} /></button></div>{children}{!foot && <p className="err" role="alert">{err}</p>}{foot && <div className="foot">{say && !err && <p className="say1">{say}</p>}<p className="err" role="alert">{err}</p>{foot}</div>}</form></dialog>;
}
export const Chips = ({ items, value, set, wrap }) => { const r = useRef(null); useEffect(() => { const b = !wrap && r.current && r.current.querySelector('.on'); if (b) r.current.scrollLeft = b.offsetLeft - r.current.offsetLeft - 40; }, [value, wrap]); return <div ref={r} className={'chips' + (wrap ? ' wrap' : '')}>{items.map(([v, l, c]) => <button type="button" key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => set(v)}>{c && <span className={'dot ' + c} />}{l}</button>)}</div>; };
export const Seg = ({ items, value, set }) => <div className="seg">{items.map(([v, l]) => <button type="button" key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => set(v)}>{l}</button>)}</div>;
export const Meter = ({ part, cls = '' }) => <div className="meter"><i className={cls} style={{ width: Math.min(100, Math.max(0, part * 100)) + '%' }} /></div>;
export function CatSelect({ dir, regime, value, set, empty = 'Classer plus tard' }) { const g = {}; C.CATS.filter(c => c.dir === dir && !/^w/.test(c.id) && (!c.archived || c.id === value) && (!regime || (regime === 'perso') === C.isPerso(c.id))).forEach(c => (g[c.group] = g[c.group] || []).push(c)); return <select value={value || ''} onChange={e => set(e.target.value)}><option value="">{empty}</option>{Object.entries(g).map(([k, l]) => <optgroup key={k} label={k}>{l.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</optgroup>)}</select>; }
export function NodeSelect({ value, set, empty = 'Aucun projet', entity, not }) { const { S } = useApp(); const out = []; const walk = (p, d) => S.nodes.filter(n => (n.parent || '') === p && !n.archived && (!not || !not.has(n.id))).forEach(n => { if (!entity || n.entity === entity) out.push([n.id, '\u00a0\u00a0'.repeat(d) + n.name]); walk(n.id, d + 1); }); walk('', 0); return <select value={value || ''} onChange={e => set(e.target.value)}><option value="">{empty}</option>{out.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>; }
export const EntSelect = ({ value, set, noPerso, empty }) => { const { S } = useApp(); return <select value={value || ''} onChange={e => set(e.target.value)}>{empty && <option value="">{empty}</option>}{S.cfg.entities.filter(e => !e.archived && !e.hidden && (!noPerso || e.regime !== 'perso')).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>; };
export const AccSelect = ({ value, set, empty }) => { const { S } = useApp(); return <select value={value || ''} onChange={e => set(e.target.value)}>{empty && <option value="">{empty}</option>}{S.accounts.filter(a => !a.hidden && (!a.archived || a.id === value)).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>; };
export async function shrink(file) { if (!/^image\//.test(file.type)) return file; try { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(x => r(x ? new File([x], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file), 'image/jpeg', .82)); } catch { return file; } }
export async function upload(file) { const f = new FormData(); f.append('file', await shrink(file)); const r = await fetch('/api/file', { method: 'POST', body: f }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Fichier non envoyé.'); return j.id; }
export function saveBlob(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
