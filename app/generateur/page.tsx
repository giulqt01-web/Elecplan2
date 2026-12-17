"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { initialChantier, scopeChantiers, chantierHref } from "@/lib/chantier-context";
import { genererInstallation, type PieceQ, type DedieQ, type TypePiece, type Installation } from "@/lib/generateur";
import { planEnregistrement } from "@/lib/enregistrement";
import ControlesRgie from "../shared/ControlesRgie";

type Chantier = { id: string; nom: string };
type Coffret = { id: string; nom: string; nombre_rangees: number; modules_par_rangee: number };
const types: [TypePiece, string][] = [["sejour","Séjour"],["cuisine","Cuisine"],["chambre","Chambre"],["sdb","Salle de bain"],["wc","WC"],["hall","Hall"],["autre","Autre"]];
const CALIBRES = [10, 16, 20, 25, 32, 40], SECTIONS = [1.5, 2.5, 4, 6, 10, 16];
const nouveauDedie = (nom = ""): DedieQ => ({ nom, calibre: 20, section: 2.5, poles: 2 });
// Réduit la photo avant l'envoi (limite de taille et de coût).
function reduireImage(fichier: File): Promise<string> {
  return new Promise((ok, ko) => {
    const lecteur = new FileReader();
    lecteur.onerror = () => ko(new Error("Image illisible."));
    lecteur.onload = () => { const img = new Image(); img.onerror = () => ko(new Error("Image illisible."));
      img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)); const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        const cx = cv.getContext("2d"); if (!cx) { ko(new Error("Image illisible.")); return; } cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height); ok(cv.toDataURL("image/jpeg", 0.85)); };
      img.src = String(lecteur.result); };
    lecteur.readAsDataURL(fichier);
  });
}
const nouvelle = (): PieceQ => ({ nom: "", type: "sejour", prises: 4, lumieres: 1, interrupteurs: 1 });

export default function GenerateurPage() {
  const [chantiers, setChantiers] = useState<Chantier[]>([]);
  const [chantier, setChantier] = useState("");
  const [coffrets, setCoffrets] = useState<Coffret[]>([]);
  const [coffret, setCoffret] = useState("");
  const [pieces, setPieces] = useState<PieceQ[]>([{ ...nouvelle(), nom: "Séjour" }, { ...nouvelle(), nom: "Cuisine", type: "cuisine", prises: 5 }]);
  const [general, setGeneral] = useState(true);
  const [dedies, setDedies] = useState<DedieQ[]>([]);
  const [iaTexte, setIaTexte] = useState("");
  const [iaImage, setIaImage] = useState("");
  const [iaConsent, setIaConsent] = useState(false);
  const [iaBusy, setIaBusy] = useState(false);
  const [iaNotes, setIaNotes] = useState<string[]>([]);
  const [apercu, setApercu] = useState<Installation | null>(null);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { const q = new URLSearchParams(window.location.search).get("q"); if (q) setIaTexte(q.slice(0, 1500)); }, []);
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
  async function remplirAvecIA() {
    setErreur(""); setInfo(""); setIaNotes([]); setIaBusy(true);
    try {
      const { data } = await supabase.auth.getSession(); if (!data.session) throw new Error("Connexion requise");
      const res = await fetch("/api/ia-questionnaire", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ description: iaTexte, image: iaImage, consent: iaConsent }) });
      const r = await res.json(); if (!res.ok) throw new Error(r.error || "Erreur IA");
      setApercu(null); setPieces(r.pieces as PieceQ[]); setDedies((r.dedies as string[]).map(n => nouveauDedie(n)));
      setIaNotes([...(r.hypotheses as string[]), ...(r.ecartes ? [`${r.ecartes} élément(s) non exploitable(s) ignoré(s).`] : [])]);
      setInfo("Questionnaire rempli par l'IA : relisez et corrigez les pièces, les nombres et les circuits dédiés, puis cliquez sur « Générer l'aperçu ».");
    } catch (e) { setErreur((e as Error).message); } finally { setIaBusy(false); }
  }
  function generer() { setErreur(""); setInfo("");
    try { if (!pieces.length) throw new Error("Ajoutez au moins une pièce."); setApercu(genererInstallation({ pieces, dedies: dedies.filter(d => d.nom.trim()), differentielGeneral: general })); }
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
    <section className="bg-white rounded-xl p-4 mb-4 border-2 border-amber-300">
      <h2 className="font-bold mb-1">✨ Remplir avec l'IA <span className="text-xs font-normal text-slate-500">(expérimental)</span></h2>
      <p className="text-sm text-slate-600 mb-2">Décrivez l'habitation ou joignez une photo / capture du plan. L'IA remplit seulement les pièces, le nombre de prises et de lumières, et les appareils dédiés. Elle ne choisit ni calibre ni protection : le générateur s'en charge avec les règles, et vous relisez tout.</p>
      <textarea className="block w-full border rounded p-2" rows={3} maxLength={4000} placeholder="Ex. : appartement 2 chambres, séjour, cuisine équipée (four, lave-vaisselle), salle de bain, WC, hall, cave avec lave-linge et séchoir" value={iaTexte} onChange={e => setIaTexte(e.target.value)} />
      <div className="flex flex-wrap items-center gap-3 mt-2">
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => { setIaImage(""); const f = e.target.files?.[0]; if (!f) return; try { setIaImage(await reduireImage(f)); } catch (x) { setErreur((x as Error).message); } }} />
        {iaImage && <button type="button" className="text-sm underline" onClick={() => setIaImage("")}>Retirer le plan</button>}
      </div>
      <label className="flex items-start gap-2 text-sm mt-2"><input type="checkbox" className="mt-1" checked={iaConsent} onChange={e => setIaConsent(e.target.checked)} /> J'accepte que ce texte et cette image soient envoyés à un service d'IA (OpenAI) pour cette demande. Je n'y mets pas de données personnelles ni confidentielles.</label>
      <button type="button" disabled={iaBusy || !iaConsent || (!iaTexte.trim() && !iaImage)} className="rounded p-2 bg-yellow-400 font-bold mt-2 disabled:opacity-50" onClick={() => void remplirAvecIA()}>{iaBusy ? "L'IA travaille…" : "Remplir le questionnaire"}</button>
      {iaNotes.length > 0 && <div className="mt-3 rounded bg-amber-50 border border-amber-300 p-3 text-sm"><b>Hypothèses de l'IA à vérifier :</b><ul className="list-disc pl-5">{iaNotes.map(n => <li key={n}>{n}</li>)}</ul></div>}
    </section>
    <section className="bg-white rounded-xl p-4">
      <h2 className="font-bold mb-2">Pièces</h2>
      {pieces.map((p, i) => <div key={i} className="grid grid-cols-6 gap-2 items-end mb-2">
        <label className="col-span-2">Nom<input className="block w-full border rounded p-2" value={p.nom} onChange={e => maj(i, { nom: e.target.value })} /></label>
        <label>Type<select className="block w-full border rounded p-2" value={p.type} onChange={e => maj(i, { type: e.target.value as TypePiece })}>{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Prises<input type="number" min={0} max={100} className="block w-full border rounded p-2" value={p.prises} onChange={e => maj(i, { prises: Number(e.target.value) })} /></label>
        <label>Lumières<input type="number" min={0} max={100} className="block w-full border rounded p-2" value={p.lumieres} onChange={e => maj(i, { lumieres: Number(e.target.value) })} /></label>
        <button type="button" className="border rounded p-2" onClick={() => { setApercu(null); setPieces(x => x.filter((_, k) => k !== i)); }}>Retirer</button>
      </div>)}
      <h2 className="font-bold mt-5 mb-1">Circuits dédiés <span className="text-xs font-normal text-slate-500">(four, lave-linge, cuisinière…)</span></h2>
      {dedies.map((d, i) => <div key={i} className="grid grid-cols-6 gap-2 items-end mb-2">
        <label className="col-span-2">Appareil<input className="block w-full border rounded p-2" value={d.nom} onChange={e => { setApercu(null); setDedies(x => x.map((y, k) => k === i ? { ...y, nom: e.target.value } : y)); }} /></label>
        <label>Calibre (A)<select className="block w-full border rounded p-2" value={d.calibre} onChange={e => { setApercu(null); setDedies(x => x.map((y, k) => k === i ? { ...y, calibre: Number(e.target.value) } : y)); }}>{CALIBRES.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
        <label>Section (mm²)<select className="block w-full border rounded p-2" value={d.section} onChange={e => { setApercu(null); setDedies(x => x.map((y, k) => k === i ? { ...y, section: Number(e.target.value) } : y)); }}>{SECTIONS.map(c => <option key={c} value={c}>{String(c).replace(".", ",")}</option>)}</select></label>
        <button type="button" className="border rounded p-2" onClick={() => { setApercu(null); setDedies(x => x.filter((_, k) => k !== i)); }}>Retirer</button>
      </div>)}
      <button type="button" className="border rounded p-2 mb-2" onClick={() => { setApercu(null); setDedies(x => [...x, nouveauDedie()]); }}>+ Circuit dédié</button>
      <p className="text-xs text-slate-500 mb-2">Calibre et section sont à choisir par vous (20 A / 2,5 mm² par défaut) : l'aperçu les contrôle avec les règles.</p>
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
