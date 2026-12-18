"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { initialChantier, scopeChantiers, chantierHref } from "@/lib/chantier-context";
import { genererInstallation, type PieceQ, type DedieQ, type TypePiece, type Installation } from "@/lib/generateur";
import { planEnregistrement } from "@/lib/enregistrement";
import ControlesRgie from "../shared/ControlesRgie";
import { analyserDescription } from "@/lib/dictee";
import { MODELES, depuisChantier } from "@/lib/modeles";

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
const RAPIDES: { nom: string; type: TypePiece; prises: number; lumieres: number }[] = [
  { nom: "Séjour", type: "sejour", prises: 6, lumieres: 2 }, { nom: "Cuisine", type: "cuisine", prises: 6, lumieres: 2 }, { nom: "Chambre", type: "chambre", prises: 4, lumieres: 1 },
  { nom: "Salle de bain", type: "sdb", prises: 2, lumieres: 1 }, { nom: "WC", type: "wc", prises: 1, lumieres: 1 }, { nom: "Hall", type: "hall", prises: 2, lumieres: 1 },
  { nom: "Bureau", type: "autre", prises: 4, lumieres: 1 }, { nom: "Buanderie", type: "autre", prises: 3, lumieres: 1 }, { nom: "Garage", type: "autre", prises: 3, lumieres: 1 }, { nom: "Cave", type: "autre", prises: 2, lumieres: 1 },
];
const APPAREILS = ["Four", "Plaque de cuisson", "Lave-vaisselle", "Lave-linge", "Sèche-linge", "Chaudière", "Pompe à chaleur", "Boiler", "Borne de recharge"];
function Pas({ l, v, set, max = 100 }: { l: string; v: number; set: (n: number) => void; max?: number }) {
  return <div className="text-sm"><span className="mb-1 block text-xs font-semibold text-slate-500">{l}</span>
    <div className="flex items-center gap-1">
      <button type="button" aria-label={`Moins de ${l.toLowerCase()}`} disabled={v <= 0} className="h-10 w-10 rounded-lg border border-slate-300 bg-white text-xl disabled:opacity-30" onClick={() => set(Math.max(0, v - 1))}>−</button>
      <input aria-label={l} inputMode="numeric" className="h-10 w-12 rounded-lg border border-slate-300 text-center" value={v} onChange={e => { const n = Number(e.target.value.replace(/\D/g, "")); set(Math.min(max, Number.isFinite(n) ? n : 0)); }} />
      <button type="button" aria-label={`Plus de ${l.toLowerCase()}`} className="h-10 w-10 rounded-lg border border-slate-300 bg-white text-xl" onClick={() => set(Math.min(max, v + 1))}>+</button>
    </div></div>;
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
  const [dicte, setDicte] = useState(false);
  const [fait, setFait] = useState(false);
  const [notesLocales, setNotesLocales] = useState<string[]>([]);
  const reco = useRef<{ stop: () => void } | null>(null);
  const [iaImage, setIaImage] = useState("");
  const [iaConsent, setIaConsent] = useState(false);
  const [iaBusy, setIaBusy] = useState(false);
  const [iaNotes, setIaNotes] = useState<string[]>([]);
  const [apercu, setApercu] = useState<Installation | null>(null);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [mesModeles, setMesModeles] = useState<{ id: string; nom: string; pieces: PieceQ[]; dedies: string[] }[]>([]);
  const [sources, setSources] = useState<Chantier[]>([]);
  const [nomModele, setNomModele] = useState<string | null>(null);

  useEffect(() => { const q = new URLSearchParams(window.location.search).get("q"); if (q) { setIaTexte(q.slice(0, 1500)); analyser(q.slice(0, 1500)); } }, []);
  useEffect(() => { void (async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = "/login"; return; }
    const r = await supabase.from("chantiers").select("id,nom").eq("user_id", user.id).order("nom");
    if (r.error) { setErreur(r.error.message); return; }
    setChantiers(scopeChantiers(r.data || [], window.location.search));
    setChantier(initialChantier(r.data || [], window.location.search)?.id || "");
    setSources((r.data || []) as Chantier[]);
    const m = await supabase.from("modeles_installation").select("id,nom,pieces,dedies").order("nom");
    if (!m.error) setMesModeles((m.data || []) as typeof mesModeles);
  })(); }, []);
  useEffect(() => { setCoffrets([]); setCoffret(""); if (!chantier) return; let active = true;
    supabase.from("coffrets").select("id,nom,nombre_rangees,modules_par_rangee").eq("chantier_id", chantier).order("nom").then(r => {
      if (!active) return; if (r.error) setErreur(r.error.message); else { setCoffrets(r.data || []); setCoffret(r.data?.[0]?.id || ""); } });
    return () => { active = false; }; }, [chantier]);

  const maj = (i: number, p: Partial<PieceQ>) => { setApercu(null); setPieces(x => x.map((q, k) => k === i ? { ...q, ...p } : q)); };
  function analyser(texte = iaTexte) {
    setErreur(""); setInfo(""); setApercu(null);
    const r = analyserDescription(texte);
    setNotesLocales(r.notes);
    if (r.pieces.length) setPieces(r.pieces);
    if (r.pieces.length || r.dedies.length) setDedies(r.dedies.map(n => nouveauDedie(n)));
    if (r.pieces.length) setInfo("Texte analysé : relisez les pièces ci-dessous, puis « Générer l'aperçu ».");
  }
  function dicter() {
    const W = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const R = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!R) { setErreur("Dictée non disponible dans ce navigateur : utilisez le micro du clavier de votre téléphone."); return; }
    if (dicte) { reco.current?.stop(); return; }
    const r = new R(); r.lang = "fr-BE"; r.interimResults = false; r.continuous = true;
    r.onresult = (e: any) => { let t = ""; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript + ", "; if (t) setIaTexte(old => (old ? old.replace(/[\s,]*$/, ", ") : "") + t.trim()); };
    r.onend = () => setDicte(false); r.onerror = () => setDicte(false);
    reco.current = r; setDicte(true); r.start();
  }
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
  function appliquer(ps: PieceQ[], noms: string[], msg: string) {
    setErreur(""); setApercu(null); setFait(false); setNotesLocales([]);
    setPieces(ps.map(p => ({ ...p }))); setDedies(noms.map(n => nouveauDedie(n))); setInfo(msg);
  }
  function modele(valeur: string) {
    if (!valeur) return;
    const m = [...MODELES, ...mesModeles].find(x => x.id === valeur);
    if (m) appliquer(m.pieces, m.dedies, `Modèle « ${m.nom} » chargé : ajustez les nombres (+ / −), puis « Générer l'aperçu ». Les quantités d'un modèle sont un exemple de départ.`);
  }
  async function reprendre(id: string) {
    if (!id) return; setErreur(""); setInfo("");
    try {
      const co = await supabase.from("coffrets").select("id").eq("chantier_id", id); if (co.error) throw co.error;
      const ids = (co.data || []).map(x => x.id); if (!ids.length) throw new Error("Ce chantier n'a pas encore de schéma à reprendre.");
      const ci = await supabase.from("circuits").select("id,nom,type_circuit").in("coffret_id", ids); if (ci.error) throw ci.error;
      const cids = (ci.data || []).map(x => x.id); if (!cids.length) throw new Error("Ce chantier n'a pas encore de circuits.");
      const pt = await supabase.from("points_electriques").select("circuit_id,type_point,piece").in("circuit_id", cids); if (pt.error) throw pt.error;
      const r = depuisChantier(ci.data || [], pt.data || []);
      if (!r.pieces.length) throw new Error("Aucune pièce exploitable dans ce chantier (les points n'ont pas de pièce renseignée).");
      appliquer(r.pieces, r.dedies, "Installation reprise de l'ancien chantier : vérifiez les pièces et les nombres, puis « Générer l'aperçu ».");
    } catch (e) { setErreur((e as Error).message); }
  }
  async function sauverModele() {
    const nom = (nomModele || "").trim(); if (!nom) { setErreur("Donnez un nom au modèle."); return; }
    const r = await supabase.from("modeles_installation").insert({ nom, pieces: pieces, dedies: dedies.map(d => d.nom).filter(n => n.trim()) }).select("id,nom,pieces,dedies").single();
    if (r.error) { setErreur(r.error.code === "23505" ? "Un modèle porte déjà ce nom." : r.error.message); return; }
    setMesModeles(old => [...old, r.data as typeof mesModeles[number]]); setNomModele(null); setInfo(`Modèle « ${nom} » enregistré.`);
  }
  async function supprimerModele(id: string) {
    const m = mesModeles.find(x => x.id === id); if (!m || !window.confirm(`Supprimer le modèle « ${m.nom} » ?`)) return;
    const r = await supabase.from("modeles_installation").delete().eq("id", id);
    if (r.error) setErreur(r.error.message); else setMesModeles(old => old.filter(x => x.id !== id));
  }
  function ajouterRapide(r: (typeof RAPIDES)[number]) {
    setApercu(null);
    setPieces(x => { const n = x.filter(p => p.nom === r.nom || p.nom.startsWith(r.nom + " ")).length; return [...x, { nom: n ? `${r.nom} ${n + 1}` : r.nom, type: r.type, prises: r.prises, lumieres: r.lumieres, interrupteurs: 1 }]; });
  }
  function basculerAppareil(nom: string) { setApercu(null); setDedies(x => x.some(d => d.nom === nom) ? x.filter(d => d.nom !== nom) : [...x, nouveauDedie(nom)]); }
  function generer() { setErreur(""); setInfo("");
    try { if (!pieces.length) throw new Error("Ajoutez au moins une pièce."); setApercu(genererInstallation({ pieces, dedies: dedies.filter(d => d.nom.trim()), differentielGeneral: general })); }
    catch (e) { setApercu(null); setErreur((e as Error).message); } }
  async function enregistrer() {
    if (!apercu || !chantier || busy) return;
    setBusy(true); setErreur(""); setInfo("");
    let cree = "";
    try {
      let c: Coffret | null = coffrets.find(x => x.id === coffret) || null;
      if (c) {
        const [d, k] = await Promise.all([supabase.from("differentiels").select("id", { count: "exact", head: true }).eq("coffret_id", c.id), supabase.from("circuits").select("id", { count: "exact", head: true }).eq("coffret_id", c.id)]);
        if (d.error || k.error) throw d.error || k.error;
        if ((d.count || 0) + (k.count || 0) > 0) c = null; // coffret déjà utilisé : rien n'est écrasé, un nouveau coffret est créé
      }
      if (!c) {
        // Le coffret se crée tout seul : on prend la plus petite taille où tout rentre.
        const TAILLES: [number, number][] = [[2, 12], [3, 12], [3, 18], [4, 18], [4, 24], [5, 24]];
        const t = TAILLES.find(([r, m]) => !("erreur" in planEnregistrement(apercu, "x", { nombre_rangees: r, modules_par_rangee: m }, () => "x")));
        if (!t) throw new Error("Installation trop grande pour un coffret automatique : créez un coffret plus grand dans « Coffrets circuits ».");
        const q = await supabase.from("coffrets").insert({ chantier_id: chantier, nom: coffrets.length ? `Coffret ${coffrets.length + 1}` : "Coffret principal", emplacement: "", alimentation: "Monophasé 230 V", nombre_rangees: t[0], modules_par_rangee: t[1] }).select("id,nom,nombre_rangees,modules_par_rangee").single();
        if (q.error) throw q.error; c = q.data as Coffret; cree = c.id;
      }
      const plan = planEnregistrement(apercu, c.id, c, () => crypto.randomUUID());
      if ("erreur" in plan) throw new Error(plan.erreur);
      try {
        let r = await supabase.from("differentiels").insert(plan.differentiels); if (r.error) throw r.error;
        r = await supabase.from("circuits").insert(plan.circuits); if (r.error) throw r.error;
        r = await supabase.from("points_electriques").insert(plan.points); if (r.error) throw r.error;
      } catch (e) {
        await supabase.from("circuits").delete().eq("coffret_id", c.id); await supabase.from("differentiels").delete().eq("coffret_id", c.id);
        if (cree) await supabase.from("coffrets").delete().eq("id", cree);
        throw new Error(`Enregistrement annulé : ${(e as Error).message}${/alimente_par/.test((e as Error).message) ? " (migration 027 à exécuter)" : ""}`);
      }
      setCoffrets(old => old.some(x => x.id === c!.id) ? old : [...old, c!]); setCoffret(c.id);
      setInfo(`Schéma créé (${c.nom} créé automatiquement).`); setFait(true);
    } catch (e) { setErreur((e as Error).message); } finally { setBusy(false); }
  }

  return <main className="max-w-[1100px] mx-auto p-6">
    <h1 className="text-2xl font-bold">Nouvelle installation</h1>
    <p className="text-slate-600">Étape 1 : décrivez l'installation, le schéma unifilaire se crée. Étape 2 : le plan de position. Le coffret se crée tout seul. Règles RGIE = hypothèses de travail à valider.</p>
    <div className="my-4 rounded-xl bg-white p-4 border-2 border-yellow-300">
      <label className="block font-bold">Chantier<select className="mt-1 block w-full border rounded p-2 font-normal" value={chantier} onChange={e => { setApercu(null); setFait(false); setChantier(e.target.value); }}>{chantiers.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
      <h2 className="font-bold mt-4 mb-1">Décrivez l'installation <span className="text-xs font-normal text-slate-500">(écrivez ou dictez, libre)</span></h2>
      <textarea className="block w-full border rounded p-2" rows={4} maxLength={4000} placeholder="Ex. : séjour 6 prises 2 lumières, cuisine 8 prises 3 spots four lave-vaisselle, 2 chambres 4 prises, salle de bain 2 prises, wc, hall" value={iaTexte} onChange={e => setIaTexte(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <button type="button" className={"rounded p-2 border font-semibold " + (dicte ? "bg-red-100 border-red-400" : "bg-white")} onClick={dicter}>{dicte ? "⏹ Arrêter la dictée" : "🎤 Dicter"}</button>
        <button type="button" disabled={!iaTexte.trim()} className="rounded p-2 bg-yellow-400 font-bold disabled:opacity-50" onClick={() => analyser()}>Analyser mon texte →</button>
        <span className="text-xs text-slate-500">Gratuit, sans IA. Vous pouvez tout corriger ensuite.</span>
      </div>
      {notesLocales.length > 0 && <ul className="mt-3 list-disc pl-5 text-sm text-amber-900">{notesLocales.map(n => <li key={n}>{n}</li>)}</ul>}
      <div className="mt-4 grid gap-2 border-t border-yellow-200 pt-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Ou partir d'un modèle
          <select className="mt-1 block w-full rounded border p-2 font-normal" value="" onChange={e => modele(e.target.value)}>
            <option value="">Choisir un modèle…</option>
            <optgroup label="Exemples de départ">{MODELES.map(m => <option key={m.id} value={m.id}>{m.nom}</option>)}</optgroup>
            {mesModeles.length > 0 && <optgroup label="Mes modèles">{mesModeles.map(m => <option key={m.id} value={m.id}>{m.nom}</option>)}</optgroup>}
          </select></label>
        <label className="text-sm font-semibold">Ou reprendre un ancien chantier
          <select className="mt-1 block w-full rounded border p-2 font-normal" value="" onChange={e => void reprendre(e.target.value)}>
            <option value="">Choisir un chantier…</option>
            {sources.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select></label>
      </div>
    </div>
    {coffrets.length > 1 && <label className="block my-3">Coffret à remplir (vide)<select className="block w-full border rounded p-2" value={coffret} onChange={e => setCoffret(e.target.value)}>{coffrets.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>}
    <details className="bg-white rounded-xl p-4 mb-4 border border-amber-300"><summary className="cursor-pointer font-bold">✨ Remplir avec l'IA, ou une photo de plan <span className="text-xs font-normal text-slate-500">(expérimental, optionnel)</span></summary>
      <p className="text-sm text-slate-600 mb-2">Utilisez le texte ci-dessus et/ou joignez une photo / capture du plan. L'IA remplit seulement les pièces, le nombre de prises et de lumières, et les appareils dédiés. Elle ne choisit ni calibre ni protection : le générateur s'en charge avec les règles, et vous relisez tout.</p>
      <div className="flex flex-wrap items-center gap-3 mt-2">
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => { setIaImage(""); const f = e.target.files?.[0]; if (!f) return; try { setIaImage(await reduireImage(f)); } catch (x) { setErreur((x as Error).message); } }} />
        {iaImage && <button type="button" className="text-sm underline" onClick={() => setIaImage("")}>Retirer le plan</button>}
      </div>
      <label className="flex items-start gap-2 text-sm mt-2"><input type="checkbox" className="mt-1" checked={iaConsent} onChange={e => setIaConsent(e.target.checked)} /> J'accepte que ce texte et cette image soient envoyés à un service d'IA (OpenAI) pour cette demande. Je n'y mets pas de données personnelles ni confidentielles.</label>
      <button type="button" disabled={iaBusy || !iaConsent || (!iaTexte.trim() && !iaImage)} className="rounded p-2 bg-yellow-400 font-bold mt-2 disabled:opacity-50" onClick={() => void remplirAvecIA()}>{iaBusy ? "L'IA travaille…" : "Remplir le questionnaire"}</button>
      {iaNotes.length > 0 && <div className="mt-3 rounded bg-amber-50 border border-amber-300 p-3 text-sm"><b>Hypothèses de l'IA à vérifier :</b><ul className="list-disc pl-5">{iaNotes.map(n => <li key={n}>{n}</li>)}</ul></div>}
    </details>
    <section className="bg-white rounded-xl p-4">
      <h2 className="font-bold mb-2">Pièces</h2>
      <div className="mb-3 flex flex-wrap gap-2">{RAPIDES.map(r => <button key={r.nom} type="button" className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold hover:border-yellow-500" onClick={() => ajouterRapide(r)}>+ {r.nom}</button>)}
        <button type="button" className="rounded-full border border-dashed border-slate-400 bg-white px-3 py-1.5 text-sm" onClick={() => { setApercu(null); setPieces(x => [...x, nouvelle()]); }}>+ Autre pièce</button></div>
      {pieces.map((p, i) => <div key={i} className="mb-2 rounded-xl border border-slate-200 p-3">
        <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[2fr_1fr_auto]">
          <input aria-label="Nom de la pièce" placeholder="Nom de la pièce" className="rounded-lg border border-slate-300 p-2 font-semibold" value={p.nom} onChange={e => maj(i, { nom: e.target.value })} />
          <select aria-label="Type de pièce" className="rounded-lg border border-slate-300 p-2" value={p.type} onChange={e => maj(i, { type: e.target.value as TypePiece })}>{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button type="button" aria-label={`Retirer ${p.nom || "la pièce"}`} className="rounded-lg border border-red-300 px-3 text-red-700" onClick={() => { setApercu(null); setPieces(x => x.filter((_, k) => k !== i)); }}>✕</button>
        </div>
        <div className="mt-2 flex flex-wrap gap-4">
          <Pas l="Prises" v={p.prises} set={n => maj(i, { prises: n })} />
          <Pas l="Lumières" v={p.lumieres} set={n => maj(i, { lumieres: n })} />
          <Pas l="Interrupteurs" v={p.interrupteurs ?? 1} set={n => maj(i, { interrupteurs: n })} max={20} />
        </div>
      </div>)}
      <h2 className="font-bold mt-5 mb-1">Circuits dédiés <span className="text-xs font-normal text-slate-500">(touchez pour ajouter ou retirer)</span></h2>
      <div className="mb-2 flex flex-wrap gap-2">{APPAREILS.map(n => { const on = dedies.some(d => d.nom === n); return <button key={n} type="button" aria-pressed={on} className={"rounded-full border px-3 py-1.5 text-sm font-semibold " + (on ? "border-yellow-500 bg-yellow-400" : "border-slate-300 bg-white")} onClick={() => basculerAppareil(n)}>{on ? "✓ " : "+ "}{n}</button>; })}</div>
      {dedies.map((d, i) => <div key={i} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end mb-2">
        <label className="col-span-2">Appareil<input className="block w-full border rounded p-2" value={d.nom} onChange={e => { setApercu(null); setDedies(x => x.map((y, k) => k === i ? { ...y, nom: e.target.value } : y)); }} /></label>
        <label>Calibre (A)<select className="block w-full border rounded p-2" value={d.calibre} onChange={e => { setApercu(null); setDedies(x => x.map((y, k) => k === i ? { ...y, calibre: Number(e.target.value) } : y)); }}>{CALIBRES.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
        <label>Section (mm²)<select className="block w-full border rounded p-2" value={d.section} onChange={e => { setApercu(null); setDedies(x => x.map((y, k) => k === i ? { ...y, section: Number(e.target.value) } : y)); }}>{SECTIONS.map(c => <option key={c} value={c}>{String(c).replace(".", ",")}</option>)}</select></label>
        <button type="button" className="border rounded p-2" onClick={() => { setApercu(null); setDedies(x => x.filter((_, k) => k !== i)); }}>Retirer</button>
      </div>)}
      <button type="button" className="border rounded p-2 mb-2" onClick={() => { setApercu(null); setDedies(x => [...x, nouveauDedie()]); }}>+ Autre circuit dédié</button>
      <p className="text-xs text-slate-500 mb-2">Calibre et section sont à choisir par vous (20 A / 2,5 mm² par défaut) : l'aperçu les contrôle avec les règles.</p>
      <div className="flex gap-3 items-center mt-3">
        <label className="flex items-center gap-2"><input type="checkbox" checked={general} onChange={e => { setApercu(null); setGeneral(e.target.checked); }} /> Différentiel général 300 mA en amont</label>
        <button type="button" className="rounded p-2 bg-yellow-400 font-bold ml-auto" onClick={generer}>Générer l'aperçu</button>
      </div>
      <div className="mt-3 border-t pt-3 text-sm">
        {nomModele === null ? <div className="flex flex-wrap items-center gap-3"><button type="button" className="text-blue-700 underline" disabled={!pieces.length} onClick={() => setNomModele("")}>💾 Enregistrer comme modèle</button>
          {mesModeles.map(m => <span key={m.id} className="rounded-full bg-slate-100 px-2 py-1 text-xs">{m.nom} <button type="button" aria-label={`Supprimer le modèle ${m.nom}`} className="ml-1 text-red-600" onClick={() => void supprimerModele(m.id)}>✕</button></span>)}</div>
          : <div className="flex flex-wrap gap-2"><input autoFocus aria-label="Nom du modèle" placeholder="Nom du modèle (ex. Maison type)" className="min-w-0 flex-1 rounded border p-2" value={nomModele} onChange={e => setNomModele(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void sauverModele(); }} /><button type="button" className="rounded bg-yellow-400 px-3 py-2 font-bold" onClick={() => void sauverModele()}>Enregistrer</button><button type="button" className="rounded border px-3 py-2" onClick={() => setNomModele(null)}>Annuler</button></div>}
      </div>
    </section>
    {erreur && <p role="alert" className="text-red-700 my-3">{erreur}</p>}
    {info && <p className="text-green-800 my-3">{info}</p>}
    {fait && <div className="my-3 flex flex-wrap gap-3"><Link className="rounded bg-yellow-400 px-4 py-2 font-bold" href={chantierHref("/unifilaire", chantier)}>Voir le schéma unifilaire</Link><Link className="rounded border bg-white px-4 py-2 font-bold" href={chantierHref("/plan", chantier)}>Étape 2 : plan de position →</Link><Link className="rounded border bg-white px-4 py-2" href={chantierHref("/coffrets", chantier)}>Voir le coffret</Link></div>}
    {apercu && <section className="bg-white rounded-xl p-4 my-4">
      <h2 className="font-bold">Aperçu</h2>
      <p className="text-sm">{apercu.ddrs.length} différentiel(s) · {apercu.circuits.length} circuit(s) · {apercu.points.length} point(s)</p>
      <table className="w-full text-sm my-2"><thead><tr className="text-left"><th>Repère</th><th>Circuit</th><th>Protection</th><th>Câble</th><th>Points</th><th>Contrôle calibre</th></tr></thead><tbody>
        {apercu.circuits.map(c => { const k = apercu.controles.find(x => x.circuit === c.repere)?.resultat; return <tr key={c.id} className="border-t"><td><b>{c.repere}</b></td><td>{c.nom}</td><td>{c.poles}P {c.calibre} A {c.courbe}</td><td>{c.type_cable} {c.nombre_conducteurs}×{c.section} mm²</td><td>{apercu.points.filter(p => p.circuit_id === c.id).length}</td><td className={k?.etat === "ok" ? "text-green-800" : "text-red-700"}>{k?.etat}</td></tr>; })}
      </tbody></table>
      <ControlesRgie entree={apercu} profilFixe="neuf" />
      <ul className="list-disc pl-5 text-sm text-amber-900">{apercu.avertissements.map(a => <li key={a}>{a}</li>)}</ul>
      <button type="button" disabled={busy || !chantier || fait} className="rounded p-2 bg-slate-900 text-white mt-3 disabled:opacity-50" onClick={() => void enregistrer()}>{busy ? "Création…" : "Créer le schéma unifilaire"}</button>
    </section>}
  </main>;
}
