'use client';
import { useState, type ReactNode } from 'react';
import { evaluerRegles, resume, type Entree } from '@/lib/regles-rgie';
import type { ProfilRGIE } from '@/lib/rgie';

const couleur = { ok: 'text-green-800', alerte: 'text-red-700 font-semibold', incomplet: 'text-amber-800', manuel: 'text-slate-700' } as const;
const libelle = { ok: 'OK', alerte: 'Alerte', incomplet: 'Incomplet', manuel: 'À vérifier' } as const;

export default function ControlesRgie({ entree, profilFixe, children }: { entree: Entree; profilFixe?: ProfilRGIE; children?: ReactNode }) {
  const [choix, setChoix] = useState<ProfilRGIE>('neuf');
  const [ouvert, setOuvert] = useState(false);
  const profil = profilFixe ?? choix;
  const res = evaluerRegles(entree, profil); const r = resume(res);
  const aVoir = res.filter(x => x.etat !== 'ok'); const ok = res.filter(x => x.etat === 'ok');
  return <section className="print:hidden my-3">
    <button type="button" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left">
      <span className="font-semibold">Vérification RGIE</span>
      <span className="text-sm text-slate-600"><b className={r.alerte ? 'text-red-700' : 'text-green-700'}>{r.alerte ? `${r.alerte} alerte(s)` : 'Aucune alerte'}</b>{r.incomplet + r.manuel > 0 ? ` · ${r.incomplet + r.manuel} à vérifier` : ''} {ouvert ? '▲' : '▼'}</span>
    </button>
    {ouvert && <div className="mt-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
    <div className="flex flex-wrap items-center gap-3"><b>Contrôles RGIE indicatifs</b>
      {!profilFixe && <label>Installation <select className="border rounded p-1" value={choix} onChange={e => setChoix(e.target.value as ProfilRGIE)}><option value="neuf">Neuve</option><option value="existant">Existante</option><option value="inconnu">Inconnue</option></select></label>}
      <span>{r.ok} OK · <b className={r.alerte ? 'text-red-700' : ''}>{r.alerte} alerte(s)</b> · {r.incomplet} incomplet(s) · {r.manuel} à vérifier</span></div>
    <p className="text-xs text-slate-600 my-1">Règles tirées de sources secondaires (livre blanc Vinçotte, extrait publié par Volta) : à confirmer au Livre 1 RGIE (éd. 2026). Aide à la vérification, pas une certification.</p>
    {aVoir.length > 0 && <ul className="list-disc pl-5">{aVoir.map((x, i) => <li key={i} className={couleur[x.etat]}>[{libelle[x.etat]}] {x.titre} — {x.detail} <a className="underline text-blue-700 font-normal" href={x.source} target="_blank" rel="noreferrer">source</a></li>)}</ul>}
    {ok.length > 0 && <details className="mt-1"><summary className="cursor-pointer">Règles respectées ({ok.length})</summary><ul className="list-disc pl-5">{ok.map((x, i) => <li key={i} className={couleur.ok}>{x.titre} — {x.detail} <span className="text-slate-500">({x.reference})</span></li>)}</ul></details>}
    {children}
    </div>}
  </section>;
}
