'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { useApp, saveBlob } from './ui';
const yearsOf = S => [...new Set(S.txs.filter(t => !t.past).map(t => t.date.slice(0, 4)))].sort().reverse();
export async function getBook(S, y, toast) { toast('Préparation de ton Excel…'); try { const r = await (await import('@/lib/classeur')).classeur(S, y); saveBlob(r.name, r.blob); toast('Ton Excel est prêt'); } catch (e) { console.error(e); toast('Le fichier n’a pas pu être créé.'); } }
export function BookXls() {
  const { S, toast } = useApp(), Y = yearsOf(S), [y, setY] = useState(Y[0] || ''), [busy, setBusy] = useState(false); if (!Y.length) return null;
  return <section className="box bar"><div style={{ flex: '1 1 260px' }}><h2>Mon classeur</h2><p className="mut">Tout ton argent dans un seul Excel : résumé, à traiter, opérations, mois, catégories, comptes. Privé, pour toi.</p></div>{Y.length > 1 && <select aria-label="Année du classeur" style={{ width: 110 }} value={y} onChange={x => setY(x.target.value)}>{Y.map(k => <option key={k}>{k}</option>)}</select>}<button className="pri" disabled={busy} onClick={async () => { setBusy(true); await getBook(S, y, toast); setBusy(false); }}><Download size={18} />{busy ? 'Un instant…' : `Excel ${y}`}</button></section>;
}
