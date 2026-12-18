'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

// Kits : ensembles de prestations (ex. « Salle de bain ») ajoutables d'un appui dans un devis.
export type LigneKit = { designation: string; quantite: number };
export type Kit = { id: string; nom: string; lignes: LigneKit[] };
type P = { id: string; designation: string; prix_unitaire: number };
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2';
const btn = 'rounded-lg bg-yellow-400 px-4 py-2 font-semibold text-slate-900 disabled:opacity-50';

export default function Kits({ prestations }: { prestations: P[] }) {
  const [kits, setKits] = useState<Kit[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState('');
  const [qte, setQte] = useState<Record<string, number>>({});
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function charger() {
    const r = await supabase.from('kits').select('id,nom,lignes').order('nom');
    if (r.error) setErr(r.error.message); else setKits((r.data || []) as Kit[]);
  }
  useEffect(() => { void charger(); }, []);
  const choisis = (Object.entries(qte) as [string, number][]).filter(([, n]) => n > 0);
  async function enregistrer() {
    setErr('');
    if (!nom.trim()) { setErr('Donnez un nom au kit.'); return; }
    if (!choisis.length) { setErr('Choisissez au moins une prestation.'); return; }
    setBusy(true);
    const r = await supabase.from('kits').insert({ nom: nom.trim(), lignes: choisis.map(([designation, quantite]) => ({ designation, quantite })) });
    setBusy(false);
    if (r.error) { setErr(r.error.code === '23505' ? 'Un kit porte déjà ce nom.' : r.error.message); return; }
    setNom(''); setQte({}); setQ(''); setOuvert(false); await charger();
  }
  async function supprimer(k: Kit) {
    if (!window.confirm(`Supprimer le kit « ${k.nom} » ? (vos prestations restent intactes)`)) return;
    const r = await supabase.from('kits').delete().eq('id', k.id);
    if (r.error) setErr(r.error.message); else await charger();
  }
  const filtre = prestations.filter(p => !q.trim() || p.designation.toLowerCase().includes(q.trim().toLowerCase()));
  return <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="font-bold">Kits</h2><p className="text-sm text-slate-500">Un appui dans un devis ajoute tout le kit (ex. « Salle de bain » = prises, lumières, disjoncteur…).</p></div>
      <button type="button" className={btn} onClick={() => setOuvert(o => !o)}>{ouvert ? 'Fermer' : '+ Nouveau kit'}</button>
    </div>
    {err && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
    {ouvert && <div className="mt-3 space-y-2 rounded-xl border border-yellow-300 bg-yellow-50 p-3">
      {!prestations.length ? <p className="text-sm text-slate-600">Ajoutez d’abord des prix dans le catalogue ci-dessus.</p> : <>
        <input aria-label="Nom du kit" className={input} placeholder="Nom du kit (ex. Salle de bain)" value={nom} onChange={e => setNom(e.target.value)} />
        <input aria-label="Rechercher une prestation" className={input} placeholder="Rechercher une prestation…" value={q} onChange={e => setQ(e.target.value)} />
        <ul className="max-h-64 space-y-1 overflow-y-auto">{filtre.map(p => { const n = qte[p.designation] || 0; return <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
          <span className="min-w-0 truncate">{p.designation}</span>
          <span className="flex shrink-0 items-center gap-2">
            <button type="button" aria-label={`Retirer ${p.designation}`} disabled={!n} className="h-9 w-9 rounded-lg border border-slate-300 text-lg disabled:opacity-30" onClick={() => setQte({ ...qte, [p.designation]: Math.max(0, n - 1) })}>−</button>
            <b className="w-6 text-center">{n}</b>
            <button type="button" aria-label={`Ajouter ${p.designation}`} className="h-9 w-9 rounded-lg border border-slate-300 text-lg" onClick={() => setQte({ ...qte, [p.designation]: n + 1 })}>+</button>
          </span></li>; })}</ul>
        <button type="button" className={btn} disabled={busy} onClick={() => void enregistrer()}>{busy ? '…' : `Enregistrer le kit (${choisis.reduce((t, [, n]) => t + n, 0)} ligne${choisis.reduce((t, [, n]) => t + n, 0) > 1 ? 's' : ''})`}</button>
      </>}
    </div>}
    {kits.length > 0 && <ul className="mt-3 space-y-2">{kits.map(k => <li key={k.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2">
      <div className="min-w-0"><p className="font-semibold">{k.nom}</p><p className="truncate text-xs text-slate-500">{k.lignes.map(l => `${l.quantite}× ${l.designation}`).join(', ')}</p></div>
      <button type="button" className="shrink-0 text-sm text-red-600" aria-label={`Supprimer le kit ${k.nom}`} onClick={() => void supprimer(k)}>Supprimer</button></li>)}</ul>}
  </section>;
}
