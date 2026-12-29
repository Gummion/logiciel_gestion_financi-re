'use client';
import { useState } from 'react';
import { Logo } from '@/components/Logo';
export default function NewPassword() {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function go(e) { e.preventDefault(); const f = new FormData(e.currentTarget); if (f.get('p1') !== f.get('p2')) return setErr('Les deux mots de passe sont différents.'); setBusy(true); setErr(''); try { const r = await fetch('/api/password', { method: 'POST', body: JSON.stringify({ password: f.get('p1') }) }); if (r.ok || r.status === 409) return location.replace('/'); if (r.status === 401) return location.replace('/connexion'); setErr((await r.json()).error); } catch { setErr('Pas de connexion internet.'); } setBusy(false); }
  return <main className="door"><form onSubmit={go}><Logo width={220} /><h1>Choisis ton mot de passe</h1><p className="mut">Le mot de passe provisoire ne marchera plus. Prends-en un que tu n’utilises nulle part ailleurs.</p><label className="f">Nouveau mot de passe (10 caractères ou plus)<input name="p1" type="password" autoComplete="new-password" minLength={10} required /></label><label className="f">Encore une fois<input name="p2" type="password" autoComplete="new-password" required /></label><p className="err" role="alert">{err}</p><button className="pri" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer et entrer'}</button></form></main>;
}
