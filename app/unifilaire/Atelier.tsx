'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import SymboleRgie from '../shared/SymboleRgie';
import Schema, { type Cartouche, type Selection } from './Schema';
import { nextReference } from '@/lib/schema-layout';
import { changerMultiplicite } from '@/lib/rgie-symbols';
import { supabase } from '@/lib/supabase';

type DDR = { id: string; nom: string; calibre: number; sensibilite: number; poles: number; type: string; parent_id?: string | null; arrivee_generale?: boolean | null; position: number };
type Circuit = { id: string; repere: string; nom: string; calibre: number; poles: number; courbe: string; type_cable: string; section: number; nombre_conducteurs: number; differentiel_id: string | null; position: number; type_circuit?: string | null; longueur?: number | null; notes?: string | null; largeur_modules?: number | null };
type Point = { id: string; circuit_id: string; numero: number; type_point: string; quantite: number; alimente_par?: string | null };

type Annul = { label: string; undo: () => Promise<void> };
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const input = 'w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm';
const btn = 'rounded-lg bg-yellow-400 px-3 py-2 text-sm font-semibold text-slate-900 disabled:opacity-50';
const btnLight = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50';

/** Zone de travail : déplacement au doigt/souris, zoom (pincement, molette, boutons), plein écran. */
function Viewport({ w, h, children, plein, onPlein }: { w: number; h: number; children: ReactNode; plein: boolean; onPlein: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [v, setV] = useState({ s: 1, x: 8, y: 8 });
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gest = useRef({ moved: 0, dist: 0 });

  const ajuster = useCallback(() => {
    const b = box.current; if (!b) return;
    const s = clamp((b.clientWidth - 16) / w, 0.1, 1);
    setV({ s, x: 8, y: 8 });
  }, [w]);
  useEffect(() => { ajuster(); }, [ajuster, plein]);

  const zoomAt = useCallback((cx: number, cy: number, f: number) => {
    setV(o => { const s = clamp(o.s * f, 0.1, 4), k = s / o.s; return { s, x: cx - (cx - o.x) * k, y: cy - (cy - o.y) * k }; });
  }, []);
  useEffect(() => {
    const b = box.current; if (!b) return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); const r = b.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.12 : 1 / 1.12); };
    b.addEventListener('wheel', onWheel, { passive: false });
    return () => b.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const centre = () => { const b = box.current; return b ? [b.clientWidth / 2, b.clientHeight / 2] : [0, 0]; };
  const dist = () => { const [a, b] = [...ptrs.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  return <div ref={box} className="relative select-none overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
    style={{ height: plein ? 'calc(100dvh - 16px)' : '72vh', touchAction: 'none', backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '16px 16px' }}
    onPointerDown={e => { ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); gest.current.moved = 0; if (ptrs.current.size === 2) gest.current.dist = dist(); }}
    onPointerMove={e => {
      const prev = ptrs.current.get(e.pointerId); if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      if (ptrs.current.size === 1) {
        const dx = cur.x - prev.x, dy = cur.y - prev.y; gest.current.moved += Math.abs(dx) + Math.abs(dy);
        ptrs.current.set(e.pointerId, cur); setV(o => ({ ...o, x: o.x + dx, y: o.y + dy }));
      } else if (ptrs.current.size === 2) {
        const before = gest.current.dist; ptrs.current.set(e.pointerId, cur); const now = dist(); gest.current.moved += 10;
        if (before > 0) { const [a, b] = [...ptrs.current.values()]; const r = box.current!.getBoundingClientRect(); zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, now / before); }
        gest.current.dist = now;
      }
    }}
    onPointerUp={e => { ptrs.current.delete(e.pointerId); gest.current.dist = 0; }}
    onPointerCancel={e => { ptrs.current.delete(e.pointerId); gest.current.dist = 0; }}
    onPointerLeave={e => { ptrs.current.delete(e.pointerId); gest.current.dist = 0; }}
    onClickCapture={e => { if (gest.current.moved > 6) { e.stopPropagation(); e.preventDefault(); } }}>
    <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transform: `translate(${v.x}px, ${v.y}px) scale(${v.s})`, transformOrigin: '0 0' }}>{children}</div>
    <div className="absolute left-2 top-2 flex flex-col gap-1 rounded-xl bg-white/95 p-1 shadow-md" onPointerDown={e => { e.stopPropagation(); gest.current.moved = 0; }}>
      {([['＋', 'Zoom avant', () => { const [cx, cy] = centre(); zoomAt(cx, cy, 1.3); }], ['−', 'Zoom arrière', () => { const [cx, cy] = centre(); zoomAt(cx, cy, 1 / 1.3); }], ['⤢', 'Ajuster à la largeur', ajuster], [plein ? '✕' : '⛶', plein ? 'Quitter le plein écran' : 'Plein écran', onPlein]] as [string, string, () => void][]).map(([t, l, f]) =>
        <button key={l} aria-label={l} title={l} onClick={f} className="flex h-9 w-9 items-center justify-center rounded-lg text-lg text-slate-700 hover:bg-slate-100">{t}</button>)}
    </div>
    <span className="pointer-events-none absolute bottom-2 left-2 rounded-lg bg-white/95 px-2 py-1 text-xs font-semibold text-slate-600 shadow">{Math.round(v.s * 100)} %</span>
  </div>;
}

const avec = (liste: number[], cur: number) => (liste.includes(cur) ? liste : [...liste, cur].sort((a, b) => a - b));
const Champ = ({ l, children }: { l: string; children: ReactNode }) => <label className="block"><span className="mb-0.5 block text-xs font-semibold text-slate-500">{l}</span>{children}</label>;

/** Photographie un circuit (ou des points seuls) avant suppression : renvoie la fonction qui le recrée. */
async function instantane(circuitId: string | null, ids: string[]): Promise<() => Promise<void>> {
  const liste = ids.join(',');
  const circ = circuitId ? await supabase.from('circuits').select('*').eq('id', circuitId).single() : null;
  const pts = ids.length ? await supabase.from('points_electriques').select('*').in('id', ids) : null;
  const pos = ids.length ? await supabase.from('positions_points').select('*').in('point_id', ids) : null;
  const lia = ids.length ? await supabase.from('liaisons_electriques').select('*').or(`commande_id.in.(${liste}),recepteur_id.in.(${liste})`) : null;
  const chaine = ids.length ? await supabase.from('points_electriques').select('id, alimente_par').in('alimente_par', ids) : null;
  return async () => {
    if (circ?.data) { const r = await supabase.from('circuits').insert(circ.data); if (r.error) throw r.error; }
    if (pts?.data?.length) { const r = await supabase.from('points_electriques').insert(pts.data); if (r.error) throw r.error; }
    for (const x of chaine?.data ?? []) { await supabase.from('points_electriques').update({ alimente_par: x.alimente_par }).eq('id', x.id); }
    if (pos?.data?.length) await supabase.from('positions_points').insert(pos.data);
    if (lia?.data?.length) await supabase.from('liaisons_electriques').insert(lia.data);
  };
}

/** Panneau de réglages du circuit ou du différentiel sélectionné. */
function Parametres({ sel, ddrs, circuits, points, coffretId, onClose, onChanged, onRecord }: { onRecord: (a: Annul) => void; sel: NonNullable<Selection>; ddrs: DDR[]; circuits: Circuit[]; points: Point[]; coffretId: string; onClose: () => void; onChanged: () => void }) {
  const c = sel.type === 'circuit' ? circuits.find(x => x.id === sel.id) : undefined;
  const d = sel.type === 'ddr' ? ddrs.find(x => x.id === sel.id) : undefined;
  const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    setErr('');
    if (c) setF({ repere: c.repere, nom: c.nom, calibre: String(c.calibre), courbe: c.courbe || 'C', poles: String(c.poles), section: String(c.section), type_cable: c.type_cable || '', nombre_conducteurs: String(c.nombre_conducteurs) });
    else if (d) setF({ nom: d.nom, calibre: String(d.calibre), sensibilite: String(d.sensibilite), type: d.type || 'A', poles: String(d.poles) });
  }, [sel.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c && !d) return null;
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const num = (k: string) => Number(String(f[k] ?? '').replace(',', '.'));

  async function appliquer() {
    setErr('');
    if (c) {
      const repere = (f.repere ?? '').trim();
      if (!repere || repere.length > 8) { setErr('Repère : 1 à 8 caractères.'); return; }
      if (circuits.some(x => x.id !== c.id && x.repere.trim().toUpperCase() === repere.toUpperCase())) { setErr(`Le repère ${repere} existe déjà dans ce coffret.`); return; }
      if (!(f.nom ?? '').trim()) { setErr('Donnez une légende au circuit.'); return; }
      const v = { calibre: num('calibre'), poles: num('poles'), section: num('section'), nombre_conducteurs: num('nombre_conducteurs') };
      if (!Number.isInteger(v.calibre) || v.calibre < 1 || !(v.section > 0) || !Number.isInteger(v.poles) || !Number.isInteger(v.nombre_conducteurs) || v.nombre_conducteurs < 1) { setErr('Valeurs numériques invalides.'); return; }
      setBusy(true);
      const avant = { repere: c.repere, nom: c.nom, courbe: c.courbe, type_cable: c.type_cable, calibre: c.calibre, poles: c.poles, section: c.section, nombre_conducteurs: c.nombre_conducteurs };
      const r = await supabase.from('circuits').update({ repere, nom: f.nom.trim(), courbe: f.courbe, type_cable: (f.type_cable ?? '').trim(), ...v }).eq('id', c.id);
      setBusy(false); if (r.error) { setErr(r.error.message); return; }
      onRecord({ label: `Modification du circuit ${avant.repere}`, undo: async () => { const u = await supabase.from('circuits').update(avant).eq('id', c.id); if (u.error) throw u.error; } });
    } else if (d) {
      if (!(f.nom ?? '').trim()) { setErr('Donnez un nom au différentiel.'); return; }
      const v = { calibre: num('calibre'), sensibilite: num('sensibilite'), poles: num('poles') };
      if (!Number.isInteger(v.calibre) || v.calibre < 1 || !Number.isInteger(v.sensibilite) || v.sensibilite < 1 || !Number.isInteger(v.poles)) { setErr('Valeurs numériques invalides.'); return; }
      setBusy(true);
      const r = await supabase.from('differentiels').update({ nom: f.nom.trim(), type: f.type, ...v }).eq('id', d.id);
      setBusy(false); if (r.error) { setErr(r.error.message); return; }
    }
    onChanged();
  }
  async function dupliquer() {
    if (!c) return; setErr(''); setBusy(true);
    const r = await supabase.from('circuits').insert({ coffret_id: coffretId, differentiel_id: c.differentiel_id, repere: nextReference(circuits.map(x => x.repere)), nom: `${c.nom} (copie)`, type_circuit: c.type_circuit ?? null, calibre: c.calibre, poles: c.poles, courbe: c.courbe, type_cable: c.type_cable, section: c.section, nombre_conducteurs: c.nombre_conducteurs, longueur: c.longueur ?? null, notes: c.notes ?? null, largeur_modules: c.largeur_modules ?? 2, position: Math.max(0, ...circuits.map(x => x.position ?? 0)) + 1 });
    setBusy(false); if (r.error) { setErr(r.error.message); return; }
    onChanged();
  }
  async function supprimer() {
    if (!c) return;
    const pts = points.filter(p => p.circuit_id === c.id), ids = pts.map(p => p.id);
    if (!window.confirm(`Supprimer le circuit ${c.repere} « ${c.nom} » et ses ${ids.length} point(s) ? Cette action est définitive.`)) return;
    setErr(''); setBusy(true);
    try {
      const snap = await instantane(c.id, ids);
      if (ids.length) {
        const liste = ids.join(',');
        for (const q of [
          supabase.from('liaisons_electriques').delete().or(`commande_id.in.(${liste}),recepteur_id.in.(${liste})`),
          supabase.from('positions_points').delete().in('point_id', ids),
          supabase.from('points_electriques').update({ alimente_par: null }).in('alimente_par', ids),
          supabase.from('points_electriques').delete().eq('circuit_id', c.id),
        ]) { const r = await q; if (r.error) throw r.error; }
      }
      const r = await supabase.from('circuits').delete().eq('id', c.id);
      if (r.error) throw r.error;
      onRecord({ label: `Suppression du circuit ${c.repere}`, undo: snap });
      onClose(); onChanged();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return <aside className="fixed inset-x-0 bottom-0 z-[70] max-h-[65vh] overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-4 shadow-2xl lg:static lg:z-auto lg:max-h-none lg:w-[300px] lg:self-start lg:rounded-xl lg:shadow-sm print:hidden">
    <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">{c ? `Circuit ${c.repere}` : 'Différentiel'}</h3><button aria-label="Fermer" className="px-2 text-slate-500" onClick={onClose}>✕</button></div>
    <div className="grid grid-cols-2 gap-2">
      {c && <>
        <Champ l="Repère"><input className={input} value={f.repere ?? ''} maxLength={8} onChange={set('repere')} /></Champ>
        <Champ l="Calibre (A)"><select className={input} value={f.calibre} onChange={set('calibre')}>{avec([10, 16, 20, 25, 32, 40, 50, 63], c.calibre).map(n => <option key={n} value={n}>{n} A</option>)}</select></Champ>
        <div className="col-span-2"><Champ l="Légende"><input className={input} value={f.nom ?? ''} onChange={set('nom')} /></Champ></div>
        <Champ l="Courbe"><select className={input} value={f.courbe} onChange={set('courbe')}>{['B', 'C', 'D'].map(x => <option key={x}>{x}</option>)}</select></Champ>
        <Champ l="Pôles"><select className={input} value={f.poles} onChange={set('poles')}>{avec([1, 2, 3, 4], c.poles).map(n => <option key={n} value={n}>{n}P</option>)}</select></Champ>
        <Champ l="Section (mm²)"><select className={input} value={f.section} onChange={set('section')}>{avec([1.5, 2.5, 4, 6, 10, 16, 25], c.section).map(n => <option key={n} value={n}>{String(n).replace('.', ',')}</option>)}</select></Champ>
        <Champ l="Conducteurs"><select className={input} value={f.nombre_conducteurs} onChange={set('nombre_conducteurs')}>{avec([2, 3, 4, 5], c.nombre_conducteurs).map(n => <option key={n} value={n}>{n}</option>)}</select></Champ>
        <div className="col-span-2"><Champ l="Type de câble"><input className={input} list="ep-cables" value={f.type_cable ?? ''} onChange={set('type_cable')} /><datalist id="ep-cables">{['XVB', 'XGB', 'VOB'].map(x => <option key={x} value={x} />)}</datalist></Champ></div>
        <p className="col-span-2 text-xs text-slate-500">{points.filter(p => p.circuit_id === c.id).length} point(s) raccordé(s). Les alertes RGIE se recalculent après « Appliquer ».</p>
      </>}
      {d && <>
        <div className="col-span-2"><Champ l="Nom"><input className={input} value={f.nom ?? ''} onChange={set('nom')} /></Champ></div>
        <Champ l="Calibre (A)"><select className={input} value={f.calibre} onChange={set('calibre')}>{avec([16, 25, 32, 40, 63, 80, 100], d.calibre).map(n => <option key={n} value={n}>{n} A</option>)}</select></Champ>
        <Champ l="Sensibilité (mA)"><select className={input} value={f.sensibilite} onChange={set('sensibilite')}>{avec([10, 30, 100, 300, 500], d.sensibilite).map(n => <option key={n} value={n}>{n} mA</option>)}</select></Champ>
        <Champ l="Type"><select className={input} value={f.type} onChange={set('type')}>{['AC', 'A', 'F', 'B'].map(x => <option key={x}>{x}</option>)}</select></Champ>
        <Champ l="Pôles"><select className={input} value={f.poles} onChange={set('poles')}>{avec([2, 4], d.poles).map(n => <option key={n} value={n}>{n}P</option>)}</select></Champ>
      </>}
    </div>
    {err && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      <button disabled={busy} className={btn} onClick={() => void appliquer()}>{busy ? '…' : 'Appliquer'}</button>
      {c && <button disabled={busy} className={btnLight} onClick={() => void dupliquer()}>Dupliquer</button>}
      {c && <button disabled={busy} className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50" onClick={() => void supprimer()}>Supprimer</button>}
    </div>
  </aside>;
}

/** Choix rapide d'un élément à ajouter au bout d'un circuit. */
function Ajouter({ circuit, catalogue, dernier, onAjouter, onClose }: { circuit: Circuit; catalogue: string[]; dernier?: string; onAjouter: (type: string) => void; onClose: () => void }) {
  return <aside className="fixed inset-x-0 bottom-0 z-[70] max-h-[65vh] overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-4 shadow-2xl lg:static lg:z-auto lg:max-h-none lg:w-[300px] lg:self-start lg:rounded-xl lg:shadow-sm print:hidden">
    <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Ajouter au circuit {circuit.repere}</h3><button aria-label="Fermer" className="px-2 text-slate-500" onClick={onClose}>✕</button></div>
    {dernier && <button className="mb-2 w-full rounded-lg bg-yellow-400 px-3 py-2 text-left text-sm font-semibold text-slate-900" onClick={() => onAjouter(dernier)}>+ Un de plus : {dernier}</button>}
    <div className="grid grid-cols-2 gap-1.5">
      {catalogue.map(t => <button key={t} onClick={() => onAjouter(t)} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 text-left text-xs font-medium text-slate-800 hover:border-yellow-400"><span className="shrink-0 text-slate-800"><SymboleRgie type={t} /></span><span>{t}</span></button>)}
    </div>
    <p className="mt-2 text-xs text-slate-500">Chaque appui ajoute l’élément au bout du circuit. Ferme ce panneau quand tu as fini.</p>
  </aside>;
}

export default function Atelier({ coffretId, ddrs, circuits, points, drop, detail, cartouche, onChanged, catalogue = [] }: { catalogue?: string[]; coffretId: string; ddrs: DDR[]; circuits: Circuit[]; points: Point[]; drop?: (id: string, type: string) => void; detail?: boolean; cartouche?: Cartouche; onChanged: () => void }) {
  const [sel, setSel] = useState<Selection>(null);
  const [plein, setPlein] = useState(false);
  const [ajout, setAjout] = useState<string | null>(null);
  const [histo, setHisto] = useState<Annul[]>([]);
  const [msg, setMsg] = useState('');
  const [occupe, setOccupe] = useState(false);
  const pointsRef = useRef(points); pointsRef.current = points;
  const noter = useCallback((a: Annul) => setHisto(h => [...h.slice(-29), a]), []);
  const annuler = useCallback(async () => {
    if (occupe) return;
    const a = histo[histo.length - 1]; if (!a) return;
    setOccupe(true); setMsg('');
    try { await a.undo(); setHisto(h => h.slice(0, -1)); setMsg(`Annulé : ${a.label}`); onChanged(); }
    catch (e) { setMsg('Annulation impossible : ' + (e as Error).message); }
    finally { setOccupe(false); }
  }, [histo, occupe, onChanged]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? '')) { e.preventDefault(); void annuler(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [annuler]);
  async function changerPoint(id: string, delta: 1 | -1) {
    const p = pointsRef.current.find(x => x.id === id); if (!p) return;
    const t = changerMultiplicite(p.type_point, delta);
    setMsg('');
    if (t) {
      const r = await supabase.from('points_electriques').update({ type_point: t }).eq('id', id);
      if (r.error) { setMsg(r.error.message); return; }
      noter({ label: `${p.type_point} → ${t}`, undo: async () => { const u = await supabase.from('points_electriques').update({ type_point: p.type_point }).eq('id', id); if (u.error) throw u.error; } });
      onChanged(); return;
    }
    if (delta !== -1) return;
    try {
      const snap = await instantane(null, [id]);
      const prec = p.alimente_par ?? null;
      for (const q of [
        supabase.from('liaisons_electriques').delete().or(`commande_id.eq.${id},recepteur_id.eq.${id}`),
        supabase.from('positions_points').delete().eq('point_id', id),
        supabase.from('points_electriques').update({ alimente_par: prec }).eq('alimente_par', id),
        supabase.from('points_electriques').delete().eq('id', id),
      ]) { const r = await q; if (r.error) throw r.error; }
      noter({ label: `Suppression de « ${p.type_point} »`, undo: snap });
      onChanged();
    } catch (e) { setMsg((e as Error).message); }
  }
  function ajouterAvecAnnulation(circuitId: string, type: string) {
    const avant = new Set(pointsRef.current.filter(x => x.circuit_id === circuitId).map(x => x.id));
    drop?.(circuitId, type);
    noter({ label: `Ajout de « ${type} »`, undo: async () => {
      const nouveaux = pointsRef.current.filter(x => x.circuit_id === circuitId && !avant.has(x.id)).map(x => x.id);
      if (!nouveaux.length) throw new Error('le point n’est pas encore enregistré, réessaie dans un instant');
      for (const q of [
        supabase.from('liaisons_electriques').delete().or(`commande_id.in.(${nouveaux.join(',')}),recepteur_id.in.(${nouveaux.join(',')})`),
        supabase.from('positions_points').delete().in('point_id', nouveaux),
        supabase.from('points_electriques').delete().in('id', nouveaux),
      ]) { const r = await q; if (r.error) throw r.error; }
    } });
  }
  useEffect(() => { if (ajout && !circuits.some(x => x.id === ajout)) setAjout(null); }, [ajout, circuits]);
  useEffect(() => { if (sel && !(sel.type === 'circuit' ? circuits : ddrs).some(x => x.id === sel.id)) setSel(null); }, [sel, ddrs, circuits]);
  useEffect(() => { if (!plein) return; const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, [plein]);
  return <div className={plein ? 'fixed inset-0 z-[60] flex flex-col gap-2 bg-white p-2 lg:flex-row' : 'grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]'}>
    <div className="min-w-0 flex-1">
      <div className="mb-2 flex flex-wrap items-center gap-2 print:hidden">
        <button type="button" disabled={!histo.length || occupe} onClick={() => void annuler()} className={btnLight} title="Ctrl+Z">{occupe ? '…' : '↩ Annuler'}{histo.length ? ` (${histo.length})` : ''}</button>
        {histo.length > 0 && <span className="text-xs text-slate-500">Dernière action : {histo[histo.length - 1].label}</span>}
        {msg && <span role="status" className="text-xs font-semibold text-slate-700">{msg}</span>}
      </div>
      <Schema ddrs={ddrs} circuits={circuits} points={points} drop={drop} detail={detail} cartouche={cartouche} selection={sel}
        onSelect={s => { setAjout(null); setSel(p => (p && s && p.id === s.id ? null : s)); }}
        onMultiplier={(id, delta) => void changerPoint(id, delta)}
        onAjouter={catalogue.length && drop ? (id => { setSel(null); setAjout(id); }) : undefined}
        renderViewport={(svg, w, h) => <Viewport w={w} h={h} plein={plein} onPlein={() => setPlein(p => !p)}>{svg}</Viewport>} />
    </div>
    {ajout && circuits.find(x => x.id === ajout) && <Ajouter circuit={circuits.find(x => x.id === ajout)!} catalogue={catalogue} dernier={[...points.filter(p => p.circuit_id === ajout)].sort((a, b) => a.numero - b.numero).at(-1)?.type_point} onAjouter={t => ajouterAvecAnnulation(ajout, t)} onClose={() => setAjout(null)} />}
    {sel && <Parametres onRecord={noter} sel={sel} ddrs={ddrs} circuits={circuits} points={points} coffretId={coffretId} onClose={() => setSel(null)} onChanged={onChanged} />}
  </div>;
}
