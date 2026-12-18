'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Kits from './Kits';

// Mes prix : catalogue personnel (prise 45 €, disjoncteur 30 €…) réutilisable dans les devis. Aucun prix pré-rempli.
type Prix = { id: string; designation: string; categorie: string; unite: string; prix_achat: number | null; prix_unitaire: number; tva: number };
type Form = { designation: string; categorie: string; unite: string; prix_achat: string; prix_unitaire: string; tva: string };
const CATEGORIES = ['Matériel', 'Main-d’œuvre', 'Déplacement', 'Autre'];
const UNITES = ['pièce', 'h', 'm', 'forfait', 'jour'];
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2';
const btn = 'rounded-lg bg-yellow-400 px-4 py-2 font-semibold text-slate-900 disabled:opacity-50';
const money = (n: number) => n.toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' });
const vide: Form = { designation: '', categorie: 'Matériel', unite: 'pièce', prix_achat: '', prix_unitaire: '', tva: '21' };
const nombre = (s: string) => Number(s.replace(',', '.'));

export default function MesPrix() {
  const [liste, setListe] = useState<Prix[]>([]);
  const [f, setF] = useState<Form>(vide);
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function charger() {
    const r = await supabase.from('prestations').select('id,designation,categorie,unite,prix_achat,prix_unitaire,tva').order('designation');
    if (r.error) setError(r.error.message); else setListe((r.data || []) as Prix[]);
  }
  useEffect(() => { void charger(); }, []);

  async function enregistrer() {
    setError(''); setMessage('');
    const designation = f.designation.trim();
    const pv = nombre(f.prix_unitaire || '0'), pa = f.prix_achat.trim() ? nombre(f.prix_achat) : null, tva = nombre(f.tva || '21');
    if (!designation) return setError('Indiquez un nom (ex. Prise simple).');
    if (!Number.isFinite(pv) || pv < 0) return setError('Prix de vente invalide.');
    if (pa !== null && (!Number.isFinite(pa) || pa < 0)) return setError('Prix d’achat invalide.');
    if (!Number.isFinite(tva) || tva < 0 || tva > 100) return setError('TVA invalide.');
    setBusy(true);
    const ligne = { designation, categorie: f.categorie, unite: f.unite, prix_achat: pa, prix_unitaire: pv, tva };
    const r = editing
      ? await supabase.from('prestations').update(ligne).eq('id', editing)
      : await supabase.from('prestations').upsert(ligne, { onConflict: 'user_id,designation' });
    setBusy(false);
    if (r.error) return setError(r.error.code === '23505' ? 'Ce nom existe déjà.' : r.error.message);
    setMessage(editing ? 'Prix modifié.' : 'Prix enregistré.');
    setF(vide); setEditing(null); await charger();
  }
  function modifier(p: Prix) {
    setEditing(p.id); setMessage(''); setError('');
    setF({ designation: p.designation, categorie: p.categorie, unite: p.unite, prix_achat: p.prix_achat == null ? '' : String(p.prix_achat), prix_unitaire: String(p.prix_unitaire), tva: String(p.tva) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function supprimer(p: Prix) {
    if (!window.confirm(`Supprimer « ${p.designation} » de vos prix ? Les devis déjà faits ne changent pas.`)) return;
    const r = await supabase.from('prestations').delete().eq('id', p.id);
    if (r.error) setError(r.error.message); else { if (editing === p.id) { setEditing(null); setF(vide); } await charger(); }
  }

  const filtre = useMemo(() => liste.filter(p => !q.trim() || p.designation.toLowerCase().includes(q.trim().toLowerCase())), [liste, q]);
  const groupes = useMemo(() => CATEGORIES.concat(Array.from(new Set<string>(filtre.map(p => p.categorie))).filter((c: string) => !CATEGORIES.includes(c)))
    .map(c => [c, filtre.filter(p => p.categorie === c)] as const).filter(([, l]) => l.length), [filtre]);

  return (
    <main className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-2xl font-bold">Mes prix</h1>
      <p className="mb-5 text-sm text-slate-500">Enregistrez une fois vos prix (prise, disjoncteur, heure de main-d’œuvre…). Dans un devis, un appui suffit pour les ajouter ; vous pouvez toujours écrire une ligne libre.</p>
      {error && <p role="alert" className="mb-3 rounded bg-red-50 p-3 text-red-700">{error}</p>}
      {message && <p role="status" className="mb-3 rounded bg-green-50 p-3 text-green-700">{message}</p>}

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-bold">{editing ? 'Modifier ce prix' : 'Ajouter un prix'}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">Nom<input className={input} placeholder="Prise simple, Disjoncteur 16 A, Heure de travail…" value={f.designation} onChange={e => setF({ ...f, designation: e.target.value })} /></label>
          <label>Prix de vente HT (€)<input inputMode="decimal" className={input} placeholder="45" value={f.prix_unitaire} onChange={e => setF({ ...f, prix_unitaire: e.target.value })} /></label>
          <label>Prix d’achat HT (€) <span className="text-xs text-slate-400">facultatif</span><input inputMode="decimal" className={input} value={f.prix_achat} onChange={e => setF({ ...f, prix_achat: e.target.value })} /></label>
          <label>Catégorie<select className={input} value={f.categorie} onChange={e => setF({ ...f, categorie: e.target.value })}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Unité<select className={input} value={f.unite} onChange={e => setF({ ...f, unite: e.target.value })}>{(UNITES.includes(f.unite) ? UNITES : UNITES.concat(f.unite)).map(u => <option key={u}>{u}</option>)}</select></label>
          <label>TVA<select className={input} value={f.tva} onChange={e => setF({ ...f, tva: e.target.value })}>{['0', '6', '12', '21'].map(t => <option key={t} value={t}>{t} %</option>)}</select></label>
        </div>
        <div className="mt-4 flex gap-3">
          <button className={btn} disabled={busy} onClick={() => void enregistrer()}>{editing ? 'Enregistrer les modifications' : '+ Ajouter à mes prix'}</button>
          {editing && <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={() => { setEditing(null); setF(vide); }}>Annuler</button>}
        </div>
      </section>

      {liste.length > 6 && <input className={input + ' mb-4'} placeholder="Rechercher dans mes prix…" value={q} onChange={e => setQ(e.target.value)} />}
      {!liste.length && <p className="text-slate-500">Aucun prix pour l’instant. Ajoutez par exemple « Prise simple » à 45 €.</p>}
      {groupes.map(([cat, l]) => (
        <section key={cat} className="mb-5">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">{cat} ({l.length})</h2>
          <ul className="space-y-2">{l.map(p => (
            <li key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <div className="min-w-0"><p className="truncate font-semibold">{p.designation}</p><p className="text-xs text-slate-500">{money(Number(p.prix_unitaire))} HT / {p.unite} · TVA {p.tva} %{p.prix_achat != null ? ` · achat ${money(Number(p.prix_achat))}` : ''}</p></div>
              <div className="flex shrink-0 gap-3 text-sm"><button className="text-blue-700 underline" onClick={() => modifier(p)}>Modifier</button><button className="text-red-600" aria-label={`Supprimer ${p.designation}`} onClick={() => void supprimer(p)}>×</button></div>
            </li>))}</ul>
        </section>))}
      <Kits prestations={liste} />
    </main>
  );
}
