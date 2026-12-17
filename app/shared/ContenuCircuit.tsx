"use client";
import { CATALOGUE, TYPES_CATALOGUE, nombreSocles, verifierContenu, type Composition } from "@/lib/composition";

// Choix du contenu d'un circuit (prises, lumières, commandes…) avec + / − ; les points sont câblés dans l'ordre à l'enregistrement.
export default function ContenuCircuit({ valeur, onChange, typeCircuit, desactive }: { valeur: Composition; onChange: (c: Composition) => void; typeCircuit: string; desactive?: boolean }) {
  const autres = Object.keys(valeur).filter(t => valeur[t] > 0 && !TYPES_CATALOGUE.includes(t));
  return <div>
    {CATALOGUE.map(g => <div key={g.groupe} className="mb-2"><div className="text-xs font-semibold uppercase text-slate-500">{g.groupe}</div>
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">{g.types.map(t => <div key={t} className="flex items-center justify-between rounded bg-slate-50 px-2 py-1 text-sm"><span>{t}</span>
        <span className="flex items-center gap-2">
          <button type="button" aria-label={`Retirer ${t}`} disabled={desactive || !(valeur[t] > 0)} onClick={() => onChange({ ...valeur, [t]: Math.max(0, (valeur[t] || 0) - 1) })} className="h-8 w-8 rounded border bg-white disabled:opacity-30">−</button>
          <b className="w-5 text-center">{valeur[t] || 0}</b>
          <button type="button" aria-label={`Ajouter ${t}`} disabled={desactive || (valeur[t] || 0) >= 30} onClick={() => onChange({ ...valeur, [t]: (valeur[t] || 0) + 1 })} className="h-8 w-8 rounded border bg-white">+</button>
        </span></div>)}</div></div>)}
    {autres.length > 0 && <p className="text-xs text-slate-600">Autres points déjà présents (conservés) : {autres.map(t => `${valeur[t]} × ${t}`).join(", ")}</p>}
    <p className="text-sm">Total : {Object.values(valeur).reduce((x: number, y: number) => x + y, 0)} point(s) · {nombreSocles(valeur)} socle(s) de prise</p>
    {verifierContenu(typeCircuit, valeur).map(w => <p key={w} className="mt-1 text-sm text-amber-800">⚠ {w}</p>)}
  </div>;
}
