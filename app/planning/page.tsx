'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ajouterJours, analyserSaisieRapide, cleJour, debutSemaine, depuisLocal, enConflit, jourSansHeure, toucheJour, validerSaisie, versLocal, type Saisie } from '@/lib/planning';

// Planning libre : aucune obligation de lier une intervention à un client ou à un chantier.
type Item = { id: string; titre: string; debut: string; fin: string; notes: string | null; termine: boolean };
type Vue = 'jour' | 'semaine' | 'mois';
type Form = Saisie & { notes: string };

const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2';
const btn = 'rounded-lg bg-yellow-400 px-4 py-2 font-semibold text-slate-900 disabled:opacity-50';
const btnLight = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50';
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const heure = (iso: string) => versLocal(iso).heure;
const vide = (date: string): Form => ({ titre: '', date, heureDebut: '08:00', dateFin: date, heureFin: '09:00', notes: '' });

export default function Planning() {
  const [items, setItems] = useState<Item[]>([]);
  const [ancre, setAncre] = useState(() => jourSansHeure(new Date()));
  const [vue, setVue] = useState<Vue>('jour');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [f, setF] = useState<Form>(vide(cleJour(new Date())));
  const [vu, setVu] = useState<Item | null>(null);
  const [rapide, setRapide] = useState('');
  const [jourRapide, setJourRapide] = useState(cleJour(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const aujourdhui = jourSansHeure(new Date());

  async function load() {
    const r = await supabase.from('interventions').select('id,titre,debut,fin,notes,termine').gte('fin', ajouterJours(aujourdhui, -90).toISOString()).order('debut').limit(1000);
    if (r.error) setError(r.error.message); else setItems((r.data ?? []) as Item[]);
  }
  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const debutSem = debutSemaine(ancre);
  const jours = Array.from({ length: 7 }, (_, n) => ajouterJours(debutSem, n));
  const colonnes = jours.filter((j, n) => n < 5 || items.some(i => toucheJour(i, j)));

  function nouveau(jour: Date) { setF(vide(cleJour(jour))); setEditing(null); setVu(null); setError(''); setOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function modifier(it: Item) {
    const d = versLocal(it.debut), e = versLocal(it.fin);
    setF({ titre: it.titre, date: d.date, heureDebut: d.heure, dateFin: e.date, heureFin: e.heure, notes: it.notes ?? '' });
    setEditing(it.id); setVu(null); setError(''); setOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const msgValide = validerSaisie(f);
  const conflits = !msgValide ? enConflit(items, depuisLocal(f.date, f.heureDebut), depuisLocal(f.dateFin, f.heureFin), editing) : [];

  async function sauver() {
    setError('');
    const m = validerSaisie(f);
    if (m) { setError(m); return; }
    setBusy(true);
    const ligne = { titre: f.titre.trim(), notes: f.notes.trim() || null, debut: depuisLocal(f.date, f.heureDebut), fin: depuisLocal(f.dateFin, f.heureFin) };
    const r = editing ? await supabase.from('interventions').update(ligne).eq('id', editing) : await supabase.from('interventions').insert(ligne);
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    setOpen(false); setAncre(jourSansHeure(new Date(`${f.date}T00:00`))); await load();
  }
  // Saisie rapide : « 10h chantier bxl 16h devis Waterloo » crée une ligne par heure.
  async function ajouterRapide() {
    setError('');
    const l = analyserSaisieRapide(rapide);
    if (!l) { setError('Écris l’heure d’abord, par exemple : 10h chantier Bxl 16h devis Waterloo'); return; }
    setBusy(true);
    const r = await supabase.from('interventions').insert(l.map(x => ({ titre: x.titre, debut: depuisLocal(jourRapide, x.heureDebut), fin: depuisLocal(jourRapide, x.heureFin) })));
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    setRapide(''); setAncre(jourSansHeure(new Date(`${jourRapide}T00:00`))); await load();
  }
  async function basculer(it: Item) {
    const r = await supabase.from('interventions').update({ termine: !it.termine }).eq('id', it.id);
    if (r.error) setError(r.error.message); else setItems(items.map(x => x.id === it.id ? { ...x, termine: !it.termine } : x));
  }
  async function supprimer(it: Item) {
    if (!window.confirm(`Supprimer « ${it.titre} » ?`)) return;
    const r = await supabase.from('interventions').delete().eq('id', it.id);
    if (r.error) setError(r.error.message); else { setItems(items.filter(x => x.id !== it.id)); setVu(null); }
  }

  const libelleSemaine = `${debutSem.toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' })} – ${ajouterJours(debutSem, 6).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const libelleMois = ancre.toLocaleDateString('fr-BE', { month: 'long', year: 'numeric' });
  const libelleJour = ancre.toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const pas = (n: number) => vue === 'jour' ? setAncre(ajouterJours(ancre, n)) : vue === 'semaine' ? setAncre(ajouterJours(ancre, 7 * n)) : setAncre(new Date(ancre.getFullYear(), ancre.getMonth() + n, 1));

  function carte(it: Item, jour: Date) {
    const d = new Date(it.debut), e = new Date(it.fin);
    const commence = cleJour(d) === cleJour(jour), finit = cleJour(e) === cleJour(jour) || (e.getHours() === 0 && e.getMinutes() === 0 && cleJour(ajouterJours(jour, 1)) === cleJour(e));
    const plage = commence && finit ? `${heure(it.debut)} – ${heure(it.fin)}` : commence ? `dès ${heure(it.debut)} →` : finit ? `→ ${heure(it.fin)}` : 'Toute la journée';
    return <button key={it.id} onClick={() => setVu(it)} className={`block w-full rounded-lg border-l-4 p-2 text-left text-sm shadow-sm ${it.termine ? 'border-slate-300 bg-slate-100 text-slate-400' : 'border-yellow-400 bg-white text-slate-800 ring-1 ring-slate-200'}`}>
      <span className="block text-xs font-semibold tabular-nums">{plage}</span>
      <span className={`block ${it.termine ? 'line-through' : 'font-semibold'}`}>{it.titre}</span>
    </button>;
  }

  return <main className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-bold">Planning</h1>
      <button className={btn} onClick={() => nouveau(vue === 'mois' || (vue === 'semaine' && jours.some(j => cleJour(j) === cleJour(aujourdhui)))  ? (vue === 'mois' ? ancre : aujourdhui) : ancre)}>+ Détaillé</button>
    </div>

    <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <p className="mb-2 text-sm font-semibold text-slate-700">Saisie rapide</p>
      <div className="flex flex-wrap gap-2">
        <input type="date" aria-label="Jour" className="rounded-lg border border-slate-300 px-3 py-2" value={jourRapide} onChange={e => setJourRapide(e.target.value)} />
        <input className="min-w-0 flex-1 basis-56 rounded-lg border border-slate-300 px-3 py-2" value={rapide} placeholder="10h chantier Bxl 16h devis Waterloo 18h devis La Louvière" onChange={e => setRapide(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void ajouterRapide(); }} />
        <button disabled={busy || !rapide.trim()} className={btn} onClick={() => void ajouterRapide()}>Ajouter</button>
      </div>
      <p className="mt-1 text-xs text-slate-500">Chaque heure crée une ligne d’1 h. Pour une durée : « 8h30-12h tirage câbles ».</p>
    </section>

    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

    {open && <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-bold">{editing ? 'Modifier' : 'Nouvelle ligne'}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="md:col-span-2">Texte libre<input className={input} value={f.titre} placeholder="Ex. chantier Bxl, devis Waterloo…" onChange={e => setF({ ...f, titre: e.target.value })} /></label>
        <label>Début : jour<input type="date" className={input} value={f.date} onChange={e => setF({ ...f, date: e.target.value, dateFin: f.dateFin === f.date || f.dateFin < e.target.value ? e.target.value : f.dateFin })} /></label>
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

    {vu && (() => {
      const it = items.find(x => x.id === vu.id) ?? vu;
      const long = (iso: string) => new Date(iso).toLocaleString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      return <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2"><p className={`text-lg font-bold ${it.termine ? 'text-slate-400 line-through' : ''}`}>{it.titre}</p><button className="text-slate-500" aria-label="Fermer" onClick={() => setVu(null)}>✕</button></div>
        <p className="mt-1 text-sm capitalize">{long(it.debut)} → {long(it.fin)}</p>
        {it.notes && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{it.notes}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-1"><input type="checkbox" checked={it.termine} onChange={() => void basculer(it)} /> Terminée</label>
          <button className="font-semibold text-blue-700" onClick={() => modifier(it)}>Modifier</button>
          <button className="text-red-600" onClick={() => void supprimer(it)}>Supprimer</button>
        </div>
      </section>;
    })()}

    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <button className={btnLight} aria-label="Précédent" onClick={() => pas(-1)}>‹</button>
        <button className={btnLight} onClick={() => setAncre(aujourdhui)}>Aujourd’hui</button>
        <button className={btnLight} aria-label="Suivant" onClick={() => pas(1)}>›</button>
        <span className="ml-1 font-semibold capitalize">{vue === 'jour' ? libelleJour : vue === 'semaine' ? libelleSemaine : libelleMois}</span>
      </div>
      <div className="flex overflow-hidden rounded-lg border border-slate-300 text-sm font-semibold">
        {(['jour', 'semaine', 'mois'] as Vue[]).map(v => <button key={v} onClick={() => setVue(v)} className={`px-3 py-2 capitalize ${vue === v ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}>{v}</button>)}
      </div>
    </div>

    {vue === 'jour' && (() => {
      const du = items.filter(i => toucheJour(i, ancre));
      const ce = cleJour(ancre) === cleJour(aujourdhui);
      return <section className={`rounded-xl border bg-white p-4 ${ce ? 'border-yellow-400 ring-2 ring-yellow-300' : 'border-slate-200'}`}>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-lg font-bold capitalize">{ce ? 'Aujourd’hui' : libelleJour}</p>
          <button className={btnLight} onClick={() => nouveau(ancre)}>+ Ajouter</button>
        </div>
        <div className="space-y-2">{du.map(it => carte(it, ancre))}{!du.length && <p className="py-6 text-center text-slate-400">Rien de prévu ce jour-là</p>}</div>
        <div className="mt-4 grid grid-cols-7 gap-1 border-t border-slate-100 pt-3 text-center text-xs">
          {jours.map((j, n) => { const nb = items.filter(i => toucheJour(i, j)).length; const sel = cleJour(j) === cleJour(ancre); return <button key={cleJour(j)} onClick={() => setAncre(j)} className={`rounded-lg py-1 ${sel ? 'bg-slate-900 text-white' : cleJour(j) === cleJour(aujourdhui) ? 'bg-yellow-100' : 'bg-slate-50'}`}><span className="block">{JOURS[n]}</span><span className="block font-bold">{j.getDate()}</span><span className="block h-1.5">{nb > 0 && <span className={`mx-auto block h-1.5 w-1.5 rounded-full ${sel ? 'bg-yellow-400' : 'bg-yellow-500'}`} />}</span></button>; })}
        </div>
      </section>;
    })()}

    {vue === 'semaine' && <div className="grid gap-3 lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ ['--n' as string]: colonnes.length }}>
      {colonnes.map(j => {
        const du = items.filter(i => toucheJour(i, j));
        const ce = cleJour(j) === cleJour(aujourdhui);
        return <section key={cleJour(j)} className={`rounded-xl border bg-white p-3 ${ce ? 'border-yellow-400 ring-2 ring-yellow-300' : 'border-slate-200'}`}>
          <div className="mb-2 flex items-center justify-between">
            <p className={`font-bold ${ce ? 'text-yellow-700' : 'text-slate-800'}`}>{JOURS[(j.getDay() + 6) % 7]} {j.getDate()}</p>
            <button className="rounded-md border border-slate-300 px-2 text-slate-600" aria-label={`Ajouter le ${cleJour(j)}`} onClick={() => nouveau(j)}>+</button>
          </div>
          <div className="space-y-2">{du.map(it => carte(it, j))}{!du.length && <p className="text-sm text-slate-400">Rien de prévu</p>}</div>
        </section>;
      })}
    </div>}

    {vue === 'mois' && (() => {
      const debut = debutSemaine(new Date(ancre.getFullYear(), ancre.getMonth(), 1));
      const cases = Array.from({ length: 42 }, (_, n) => ajouterJours(debut, n)).filter((d, n) => n < 35 || d.getMonth() === ancre.getMonth());
      return <div className="rounded-xl border border-slate-200 bg-white p-2">
        <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-500">{JOURS.map(j => <div key={j} className="py-1">{j}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cases.map(d => {
            const du = items.filter(i => toucheJour(i, d));
            const dansMois = d.getMonth() === ancre.getMonth(), ce = cleJour(d) === cleJour(aujourdhui);
            return <button key={cleJour(d)} onClick={() => { setAncre(d); setVue('semaine'); }} className={`min-h-16 rounded-lg border p-1 text-left align-top ${ce ? 'border-yellow-400 bg-yellow-50' : 'border-slate-100'} ${dansMois ? '' : 'opacity-40'}`}>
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
