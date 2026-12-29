'use client';
import { useState } from 'react';
import { Logo } from '@/components/Logo';
export default function Login() {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function go(e) { e.preventDefault(); setBusy(true); setErr(''); const f = new FormData(e.currentTarget); try { const r = await fetch('/api/login', { method: 'POST', body: JSON.stringify({ email: f.get('email'), password: f.get('password') }) }); const j = await r.json(); if (r.ok) return location.replace(j.change ? '/nouveau-mot-de-passe' : '/'); setErr(j.error); } catch { setErr('Pas de connexion internet.'); } setBusy(false); }
  return <main className="door"><form onSubmit={go}><h1><Logo width={260} /></h1><label className="f">Email<input name="email" type="email" autoComplete="username" required /></label><label className="f">Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label><p className="err" role="alert">{err}</p><button className="pri" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button><p className="mut">Mot de passe oublié ? Demande un nouveau lien au super administrateur.</p></form></main>;
}
