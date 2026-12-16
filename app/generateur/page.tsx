"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { initialChantier, scopeChantiers, chantierHref } from "@/lib/chantier-context";
import { genererInstallation, type PieceQ, type TypePiece, type Installation } from "@/lib/generateur";
import { planEnregistrement } from "@/lib/enregistrement";
import ControlesRgie from "../shared/ControlesRgie";

type Chantier = { id: string; nom: string };
type Coffret = { id: string; nom: string; nombre_rangees: number; modules_par_rangee: number };
const types: [TypePiece, string][] = [["sejour","Séjour"],["cuisine","Cuisine"],["chambre","Chambre"],["sdb","Salle de bain"],["wc","WC"],["hall","Hall"],["autre","Autre"]];
const nouvelle = (): PieceQ => ({ nom: "", type: "sejour", prises: 4, lumieres: 1, interrupteurs: 1 });

export default function GenerateurPage() {
  const [chantiers, setChantiers] = useState<Chantier[]>([]);
  const [chantier, setChantier] = useState("");
  const [coffrets, setCoffrets] = useState<Coffret[]>([]);
  const [coffret, setCoffret] = useState("");
  const [pieces, setPieces] = useState<PieceQ[]>([{ ...nouvelle(), nom: "Séjour" }, { ...nouvelle(), nom: "Cuisine", type: "cuisine", prises: 5 }]);
  const [general, setGeneral] = useState(true);
  const [apercu, setApercu] = useState<Installation | null>(null);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { void (async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = "/login"; return; }
    const r = await supabase.from("chantiers").select("id,nom").eq("user_id", user.id).order("nom");
    if (r.error) { setErreur(r.error.message); return; }
    setChantiers(scopeChantiers(r.data || [], window.location.search));
    setChantier(initialChantier(r.data || [], window.location.search)?.id || "");
  })(); }, []);
  useEffect(() => { setCoffrets([]); setCoffret(""); if (!chantier) return; let active = true;
    supabase.from("coffrets").select("id,nom,nombre_rangees,modules_par_rangee").eq("chantier_id", chantier).order("nom").then(r => {
      if (!active) return; if (r.error) setErreur(r.error.message); else { setCoffrets(r.data || []); setCoffret(r.data?.[0]?.id || ""); } });
    return () => { active = false; }; }, [chantier]);

  const maj = (i: number, p: Partial<PieceQ>) => { setApercu(null); setPieces(x => x.map((q, k) => k === i ? { ...q, ...p } : q)); };
  function generer() { setErreur(""); setInfo("");
    try { if (!pieces.length) throw new Error("Ajoutez au moins une pièce."); setApercu(genererInstallation({ pieces, differentielGeneral: general })); }
    catch (e) { setApercu(null); setErreur((e as Error).message); } }
  async function enregistrer() {
    const c = coffrets.find(x => x.id === coffret); if (!apercu || !c || busy) return;
    setBusy(true); setErreur(""); setInfo("");
    try {
      const [d, k] = await Promise.all([supabase.from("differentiels").select("id", { count: "exact", head: true }).eq("coffret_id", c.id), supabase.from("circuits").select("id", { count: "exact", head: true }).eq("coffret_id", c.id)]);
      if (d.error || k.error) throw d.error || k.error;
      if ((d.count || 0) + (k.count || 0) > 0) throw new Error("Ce coffret contient déjà des protections : choisissez un coffret vide (rien n'est écrasé).");
      const plan = planEnregistrement(apercu, c.id, c, () => crypto.randomUUID());
      if ("erreur" in plan) throw new Error(plan.erreur);
      try {
        let r = await supabase.from("differentiels").insert(plan.differentiels); if (r.error) throw r.error;
        r = await supabase.from("circuits").insert(plan.circuits); if (r.error) throw r.error;
        r = await supabase.from("points_electriques").insert(plan.points); if (r.error) throw r.error;
      } catch (e) {
        await supabase.from("circuits").delete().eq("coffret_id", c.id); await supabase.from("differentiels").delete().eq("coffret_id", c.id);
        throw new Error(`Enregistrement annulé : ${(e as Error).message}${/alimente_par/.test((e as Error).message) ? " (migration 027 à exécuter)" : ""}`);
      }
      setInfo("Installation enregistrée. Ouvrez le schéma unifilaire pour la consulter.");
    } catch (e) { setErreur((e as Error).message); } finally { setBusy(false); }
  }

  return <main className="max-w-[1100px] mx-auto p-6">
    <h1 className="text-2xl font-bold">Générateur de circuits</h1>
    <p className="text-slate-600">Répondez aux questions : le brouillon de circuits, protections et points chaînés est généré. Les règles utilisées sont des hypothèses de travail à valider.</p>
    <div className="grid grid-cols-2 gap-4 bg-white rounded-xl p-4 my-4">
      <label>Chantier<select className="block w-full border rounded p-2" value={chantier} onChange={e => { setApercu(null); setChantier(e.target.value); }}>{chantiers.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
      <label>Coffret (vide)<select className="block w-full border rounded p-2" value={coffret} onChange={e => setCoffret(e.target.value)}>{coffrets.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
    </div>
    <section className="bg-white rounded-xl p-4">
      <h2 className="font-bold mb-2">Pièces</h2>
      {pieces.map((p, i) => <div key={i} className="grid grid-cols-6 gap-2 items-end mb-2">
        <label className="col-span-2">Nom<input className="block w-full border rounded p-2" value={p.nom} onChange={e => maj(i, { nom: e.target.value })} /></label>
        <label>Type<select className="block w-full border rounded p-2" value={p.type} onChange={e => maj(i, { type: e.target.value as TypePiece })}>{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Prises<input type="number" min={0} max={100} className="block w-full border rounded p-2" value={p.prises} onChange={e => maj(i, { prises: Number(e.target.value) })} /></label>
        <label>Lumières<input type="number" min={0} max={100} className="block w-full border rounded p-2" value={p.lumieres} onChange={e => maj(i, { lumieres: Number(e.target.value) })} /></label>
        <button type="button" className="border rounded p-2" onClick={() => { setApercu(null); setPieces(x => x.filter((_, k) => k !== i)); }}>Retirer</button>
      </div>)}
      <div className="flex gap-3 items-center mt-3">
        <button type="button" className="border rounded p-2" onClick={() => { setApercu(null); setPieces(x => [...x, nouvelle()]); }}>+ Pièce</button>
        <label className="flex items-center gap-2"><input type="checkbox" checked={general} onChange={e => { setApercu(null); setGeneral(e.target.checked); }} /> Différentiel général 300 mA en amont</label>
        <button type="button" className="rounded p-2 bg-yellow-400 font-bold ml-auto" onClick={generer}>Générer l'aperçu</button>
      </div>
    </section>
    {erreur && <p role="alert" className="text-red-700 my-3">{erreur}</p>}
    {info && <p className="text-green-800 my-3">{info} <Link className="underline" href={chantierHref("/unifilaire", chantier)}>Ouvrir le schéma unifilaire</Link></p>}
    {apercu && <section className="bg-white rounded-xl p-4 my-4">
      <h2 className="font-bold">Aperçu</h2>
      <p className="text-sm">{apercu.ddrs.length} différentiel(s) · {apercu.circuits.length} circuit(s) · {apercu.points.length} point(s)</p>
      <table className="w-full text-sm my-2"><thead><tr className="text-left"><th>Repère</th><th>Circuit</th><th>Protection</th><th>Câble</th><th>Points</th><th>Contrôle calibre</th></tr></thead><tbody>
        {apercu.circuits.map(c => { const k = apercu.controles.find(x => x.circuit === c.repere)?.resultat; return <tr key={c.id} className="border-t"><td><b>{c.repere}</b></td><td>{c.nom}</td><td>{c.poles}P {c.calibre} A {c.courbe}</td><td>{c.type_cable} {c.nombre_conducteurs}×{c.section} mm²</td><td>{apercu.points.filter(p => p.circuit_id === c.id).length}</td><td className={k?.etat === "ok" ? "text-green-800" : "text-red-700"}>{k?.etat}</td></tr>; })}
      </tbody></table>
      <ControlesRgie entree={apercu} profilFixe="neuf" />
      <ul className="list-disc pl-5 text-sm text-amber-900">{apercu.avertissements.map(a => <li key={a}>{a}</li>)}</ul>
      <button type="button" disabled={busy || !coffret} className="rounded p-2 bg-slate-900 text-white mt-3 disabled:opacity-50" onClick={() => void enregistrer()}>{busy ? "Enregistrement…" : "Enregistrer dans le coffret"}</button>
    </section>}
  </main>;
}
