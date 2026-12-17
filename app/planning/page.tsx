'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ajouterJours, cleJour, debutSemaine, depuisLocal, enConflit, jourSansHeure, toucheJour, validerSaisie, versLocal, type Saisie } from '@/lib/planning';

type Chantier = { id: string; nom: string; adresse: string | null };
type Item = { id: string; chantier_id: string | null; titre: string; debut: string; fin: string; notes: string | null; termine: boolean };
type Vue = 'semaine' | 'mois';

const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2';
const btn = 'rounded-lg bg-yellow-400 px-4 py-2 font-semibold text-slate-900 disabled:opacity-50';
const btnLight = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50';
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const heure = (iso: string) => versLocal(iso).heure;
const vide = (date: string): Saisie & { chantier_id: string; notes: string } => ({ titre: '', date, heureDebut: '08:00', dateFin: date, heureFin: '17:00', chantier_id: '', notes: '' });

export default function Planning() {
  const [items, setItems] = useState<Item[]>([]);
  const [chantiers, setChantiers] = useState<Chantier[]>([]);
  const [ancre, setAncre] = useState(() => jourSansHeure(new Date()));
  const [vue, setVue] = useState<Vue>('semaine');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [f, setF] = useState(vide(cleJour(new Date())));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [prerempli, setPrerempli] = useState(false);
  const aujourdhui = jourSansHeure(new Date());

  async function load() {
    const depuis = ajouterJours(aujourdhui, -90).toISOString();
    const [i, c] = await Promise.all([
      supabase.from('interventions').select('id,chantier_id,titre,debut,fin,notes,termine').gte('fin', depuis).order('debut').limit(1000),
      supabase.from('chantiers').select('id,nom,adresse').order('nom'),
    ]);
    if (i.error) setError(i.error.message); else setItems((i.data ?? []) as Item[]);
    if (c.data) setChantiers(c.data as Chantier[]);
  }
  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Arrivée depuis une fiche chantier : /planning?chantier=ID ouvre le formulaire prérempli.
  useEffect(() => {
    if (prerempli || !chantiers.length) return;
    setPrerempli(true);
    const id = new URLSearchParams(window.location.search).get('chantier');
    const ch = chantiers.find(c => c.id === id);
    if (ch) { setF({ ...vide(cleJour(new Date())), chantier_id: ch.id, titre: ch.nom }); setEditing(null); setOpen(true); }
  }, [chantiers, prerempli]);

  const nomChantier = (id: string | null) => chantiers.find(c => c.id === id);
  const debutSem = debutSemaine(ancre);
  const jours = Array.from({ length: 7 }, (_, n) => ajouterJours(debutSem, n));

  function nouveau(jour: Date) { setF(vide(cleJour(jour))); setEditing(null); setError(''); setOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function modifier(it: Item) {
    const d = versLocal(it.debut), e = versLocal(it.fin);
    setF({ titre: it.titre, date: d.date, heureDebut: d.heure, dateFin: e.date, heureFin: e.heure, chantier_id: it.chantier_id ?? '', notes: it.notes ?? '' });
    setEditing(it.id); setError(''); setOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const iso = () => ({ debut: depuisLocal(f.date, f.heureDebut), fin: depuisLocal(f.dateFin, f.heureFin) });
  const msgValide = validerSaisie(f);
  const conflits = !msgValide ? enConflit(items.map(i => ({ ...i })), iso().debut, iso().fin, editing) : [];

  async function sauver() {
    setError('');
    const m = validerSaisie(f);
    if (m) { setError(m); return; }
    setBusy(true);
    const ligne = { titre: f.titre.trim(), chantier_id: f.chantier_id || null, notes: f.notes.trim() || null, ...iso() };
    const r = editing ? await supabase.from('interventions').update(ligne).eq('id', editing) : await supabase.from('interventions').insert(ligne);
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    setOpen(false); setAncre(jourSansHeure(new Date(`${f.date}T00:00`))); await load();
  }
  async function basculer(it: Item) {
    const r = await supabase.from('interventions').update({ termine: !it.termine }).eq('id', it.id);
    if (r.error) setError(r.error.message); else setItems(items.map(x => x.id === it.id ? { ...x, termine: !it.termine } : x));
  }
  async function supprimer(it: Item) {
    if (!window.confirm(`Supprimer « ${it.titre} » ?`)) return;
    const r = await supabase.from('interventions').delete().eq('id', it.id);
    if (r.error) setError(r.error.message); else setItems(items.filter(x => x.id !== it.id));
  }

  const libelleSemaine = useMemo(() => {
    const fin = ajouterJours(debutSem, 6);
    const a = debutSem.toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' });
    return `${a} – ${fin.toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }, [debutSem]);
  const libelleMois = ancre.toLocaleDateString('fr-BE', { month: 'long', year: 'numeric' });
  const pas = (n: number) => vue === 'semaine' ? setAncre(ajouterJours(ancre, 7 * n)) : setAncre(new Date(ancre.getFullYear(), ancre.getMonth() + n, 1));

  function carte(it: Item, jour: Date) {
    const ch = nomChantier(it.chantier_id);
    const d = new Date(it.debut), e = new Date(it.fin);
    const commence = cleJour(d) === cleJour(jour), finit = cleJour(e) === cleJour(jour) || (e.getHours() === 0 && e.getMinutes() === 0 && cleJour(ajouterJours(jour, 1)) === cleJour(e));
    const plage = commence && finit ? `${heure(it.debut)} – ${heure(it.fin)}` : commence ? `dès ${heure(it.debut)} →` : finit ? `→ jusqu’à ${heure(it.fin)}` : 'Toute la journée';
    return <div key={it.id} className={`rounded-lg border p-3 text-sm ${it.termine ? 'border-slate-200 bg-slate-50 text-slate-400' : 'border-yellow-300 bg-yellow-50'}`}>
      <p className="font-semibold tabular-nums">{plage}</p>
      <p className={`font-bold text-slate-900 ${it.termine ? 'line-through' : ''}`}>{it.titre}</p>
      {ch && <p className="text-slate-600">{ch.nom}</p>}
      {ch?.adresse && <a className="text-blue-700 underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ch.adresse)}`}>📍 {ch.adresse}</a>}
      {it.notes && <p className="mt-1 whitespace-pre-line text-slate-600">{it.notes}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="mr-1 flex items-center gap-1"><input type="checkbox" checked={it.termine} onChange={() => void basculer(it)} /> Terminée</label>
        <button className="text-blue-700" onClick={() => modifier(it)}>Modifier</button>
        <button className="text-red-600" onClick={() => void supprimer(it)}>Supprimer</button>
      </div>
    </div>;
  }

  return <main className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-bold">Planning</h1>
      <button className={btn} onClick={() => nouveau(vue === 'semaine' && jours.some(j => cleJour(j) === cleJour(aujourdhui)) ? aujourdhui : ancre)}>+ Intervention</button>
    </div>

    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

    {open && <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-bold">{editing ? 'Modifier l’intervention' : 'Nouvelle intervention'}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="md:col-span-2">Chantier (facultatif)
          <select className={input} value={f.chantier_id} onChange={e => { const ch = nomChantier(e.target.value); setF({ ...f, chantier_id: e.target.value, titre: f.titre.trim() || !ch ? f.titre : ch.nom }); }}>
            <option value="">Sans chantier</option>{chantiers.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select></label>
        <label className="md:col-span-2">Titre<input className={input} value={f.titre} placeholder="Ex. Tirage des câbles, dépannage, rendez-vous…" onChange={e => setF({ ...f, titre: e.target.value })} /></label>
        <label>Début : jour<input type="date" className={input} value={f.date} onChange={e => setF({ ...f, date: e.target.value, dateFin: f.dateFin < e.target.value || f.dateFin === f.date ? e.target.value : f.dateFin })} /></label>
        <label>Début : heure<input type="time" className={input} value={f.heureDebut} onChange={e => setF({ ...f, heureDebut: e.target.value })} /></label>
        <label>Fin : jour<input type="date" className={input} value={f.dateFin} onChange={e => setF({ ...f, dateFin: e.target.value })} /></label>
        <label>Fin : heure<input type="time" className={input} value={f.heureFin} onChange={e => setF({ ...f, heureFin: e.target.value })} /></label>
        <label className="md:col-span-2">Notes<textarea className={input} rows={2} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></label>
      </div>
      {conflits.length > 0 && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-800">⚠ Chevauche : {conflits.map(c => `${c.titre} (${heure(c.debut)}–${heure(c.fin)})`).join(', ')}. Tu peux quand même enregistrer.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button disabled={busy} className={btn} onClick={() => void sauver()}>Enregistrer</button>
        <button disabled={busy} onClick={() => setOpen(false)}>Fermer</button>
      </div>
    </section>}

    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <button className={btnLight} aria-label="Précédent" onClick={() => pas(-1)}>‹</button>
        <button className={btnLight} onClick={() => setAncre(aujourdhui)}>Aujourd’hui</button>
        <button className={btnLight} aria-label="Suivant" onClick={() => pas(1)}>›</button>
        <span className="ml-1 font-semibold capitalize">{vue === 'semaine' ? libelleSemaine : libelleMois}</span>
      </div>
      <div className="flex overflow-hidden rounded-lg border border-slate-300 text-sm font-semibold">
        {(['semaine', 'mois'] as Vue[]).map(v => <button key={v} onClick={() => setVue(v)} className={`px-3 py-2 capitalize ${vue === v ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}>{v}</button>)}
      </div>
    </div>

    {vue === 'semaine' && <div className="grid gap-3 lg:grid-cols-7">
      {jours.map((j, n) => {
        const du = items.filter(i => toucheJour(i, j));
        const estAujourdhui = cleJour(j) === cleJour(aujourdhui);
        return <section key={cleJour(j)} className={`rounded-xl border bg-white p-3 ${estAujourdhui ? 'border-yellow-400 ring-2 ring-yellow-300' : 'border-slate-200'} ${n > 4 && !du.length ? 'hidden lg:block' : ''}`}>
          <div className="mb-2 flex items-center justify-between">
            <p className={`font-bold ${estAujourdhui ? 'text-yellow-700' : 'text-slate-800'}`}>{JOURS[n]} {j.getDate()}</p>
            <button className="rounded-md border border-slate-300 px-2 text-slate-600" aria-label={`Ajouter le ${cleJour(j)}`} onClick={() => nouveau(j)}>+</button>
          </div>
          <div className="space-y-2">{du.map(it => carte(it, j))}{!du.length && <p className="text-sm text-slate-400">Rien de prévu</p>}</div>
        </section>;
      })}
    </div>}

    {vue === 'mois' && (() => {
      const premier = new Date(ancre.getFullYear(), ancre.getMonth(), 1);
      const debut = debutSemaine(premier);
      const cases = Array.from({ length: 42 }, (_, n) => ajouterJours(debut, n)).filter((d, n) => n < 35 || d.getMonth() === ancre.getMonth());
      return <div className="rounded-xl border border-slate-200 bg-white p-2">
        <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-500">{JOURS.map(j => <div key={j} className="py-1">{j}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cases.map(d => {
            const du = items.filter(i => toucheJour(i, d));
            const dansMois = d.getMonth() === ancre.getMonth(), estAujourdhui = cleJour(d) === cleJour(aujourdhui);
            return <button key={cleJour(d)} onClick={() => { setAncre(d); setVue('semaine'); }} className={`min-h-16 rounded-lg border p-1 text-left align-top ${estAujourdhui ? 'border-yellow-400 bg-yellow-50' : 'border-slate-100'} ${dansMois ? '' : 'opacity-40'}`}>
              <span className="text-sm font-semibold">{d.getDate()}</span>
              {du.slice(0, 2).map(i => <span key={i.id} className={`mt-0.5 block truncate rounded px-1 text-[11px] leading-4 ${i.termine ? 'bg-slate-100 text-slate-400 line-through' : 'bg-yellow-200 text-slate-900'}`}>{i.titre}</span>)}
              {du.length > 2 && <span className="text-[11px] text-slate-500">+{du.length - 2}</span>}
            </button>;
          })}
        </div>
      </div>;
    })()}
  </main>;
}
