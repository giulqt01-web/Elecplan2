"use client";
import SymboleRgie from "../shared/SymboleRgie";
import ControlesRgie from "../shared/ControlesRgie";
import Atelier from "./Atelier";
import { inspectUnifilaire } from "@/lib/unifilaire-check";
import { pointReference } from "@/lib/point-reference";
import { scopeChantiers, initialChantier, chantierHref } from "@/lib/chantier-context";
import { compter, type Composition } from "@/lib/composition";
import { enregistrerContenu } from "@/lib/contenu-db";
import ContenuCircuit from "../shared/ContenuCircuit";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

type Chantier = { id: string; nom: string; adresse: string; alimentation: string };
type Coffret = { id: string; nom: string; chantier_id: string; alimentation: string };
type DDR = { id: string; nom: string; calibre: number; sensibilite: number; poles: number; type: string; parent_id?: string | null; arrivee_generale?: boolean | null; position: number };
type Circuit = { id: string; type_circuit?: string | null; repere: string; nom: string; calibre: number; poles: number; courbe: string; type_cable: string; section: number; nombre_conducteurs: number; differentiel_id: string | null; position: number; nombre_prises: number; nombre_luminaires: number; nombre_interrupteurs: number };

type Point = { id: string; circuit_id: string; numero: number; type_point: string; nom: string | null; piece: string | null; emplacement: string | null; etage: string | null; quantite: number; alimente_par?: string | null };

type Liaison = { id: string; commande_id: string; recepteur_id: string; type_liaison: string };

const equipements = ["Prise simple","Prise double","Prise triple","Prise quadruple","Prise étanche","Prise avec terre","Prise avec protection enfant","Prise avec terre et protection enfant","Prise double avec terre et protection enfant","Plafonnier","Applique","Spot","Simple allumage","Double allumage","Va-et-vient","Bouton-poussoir"];
const nomCoffret=(nom:string)=>nom.replace(/coffret principale\b/gi,m=>m.slice(0,-1));
export default function UnifilairePage() {
  const [chantiers, setChantiers] = useState<Chantier[]>([]);
  const [coffrets, setCoffrets] = useState<Coffret[]>([]);
  const [chantier, setChantier] = useState("");
  const [coffret, setCoffret] = useState("");
  const [ddrs, setDdrs] = useState<DDR[]>([]);
  const [circuits, setCircuits] = useState<Circuit[]>([]);
  const [liaisons, setLiaisons] = useState<Liaison[]>([]);
  const [points, setPoints] = useState<Point[]>([]);
  const [erreur, setErreur] = useState("");
  const [loading, setLoading] = useState(true);
  const [format, setFormat] = useState("A4");
  const [orientation,setOrientation]=useState("landscape");
  const [installateur, setInstallateur] = useState("");
  const [compact, setCompact] = useState(true);
  const [revision, setRevision] = useState(0);
  const dernierCoffret = useRef("");
  const [texteIA, setTexteIA] = useState("");
  const [adding,setAdding]=useState(false);
  const [ouvertC,setOuvertC]=useState<string|null>(null);
  const [brouillon,setBrouillon]=useState<Composition>({});
  async function ajouterPoints(circuitId:string,type:string,count:number){if(adding||loading||!circuits.some(c=>c.id===circuitId)||!equipements.includes(type)||!Number.isInteger(count)||count<1||count>50)return;setAdding(true);setErreur("");try{const r=await supabase.from("points_electriques").select("numero").eq("circuit_id",circuitId).order("numero",{ascending:false}).limit(1);if(r.error)throw r.error;const start=Number(r.data?.[0]?.numero||0);const mine=points.filter(p=>p.circuit_id===circuitId).sort((x,y)=>x.numero-y.numero);const chaine=mine.some(p=>p.alimente_par);const ids=Array.from({length:count},()=>crypto.randomUUID());const a=await supabase.from("points_electriques").insert(Array.from({length:count},(_,i)=>({...(chaine?{id:ids[i],alimente_par:i===0?(mine[mine.length-1]?.id??null):ids[i-1]}:{}),circuit_id:circuitId,numero:start+i+1,type_point:type,quantite:1,nom:"",piece:"",emplacement:"",etage:"",notes:""}))).select();if(a.error)throw a.error;setRevision(v=>v+1);}catch(e){setErreur((e as Error).message);}finally{setAdding(false);}}
  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.href = "/login"; return; }
      const r = await supabase.from("chantiers").select("*").eq("user_id", user.id).order("nom");
      if (r.error) setErreur(r.error.message);
      else { setChantiers(scopeChantiers(r.data || [],window.location.search)); setChantier(initialChantier(r.data||[],window.location.search)?.id || ""); }
      setLoading(false);
    }
    void init();
  }, []);
  useEffect(() => {
    let active = true;
    setCoffrets([]); setCoffret(""); setDdrs([]); setCircuits([]); setPoints([]); setLiaisons([]);
    if (!chantier) { setLoading(false); return; }
    setLoading(true);
    supabase.from("coffrets").select("*").eq("chantier_id", chantier).order("nom").then(r => {
      if (!active) return;
      if (r.error) { setErreur(r.error.message); setLoading(false); }
      else { setCoffrets(r.data || []); setCoffret(r.data?.[0]?.id || ""); if (!r.data?.length) setLoading(false); }
    });
    return () => { active = false; };
  }, [chantier]);
  useEffect(() => {
    let active = true;
    if (!coffret) { dernierCoffret.current = ""; return; }
    if (dernierCoffret.current !== coffret) { setLoading(true); setDdrs([]); setCircuits([]); setPoints([]); setLiaisons([]); }
    dernierCoffret.current = coffret; setErreur("");
    Promise.all([
      supabase.from("differentiels").select("*").eq("coffret_id", coffret).order("position"),
      supabase.from("circuits").select("*").eq("coffret_id", coffret).order("position")
    ]).then(async ([d,c]) => {
      if (!active) return;
      if (d.error || c.error) setErreur(d.error?.message || c.error?.message || "Erreur");
      else {
        const rows = (c.data || []) as Circuit[];
        const r = rows.length ? await supabase.from("points_electriques").select("id,circuit_id,numero,type_point,nom,piece,emplacement,etage,quantite,alimente_par").in("circuit_id", rows.map(x => x.id)).order("numero") : {data: [], error: null};
        if (!active) return;
        if (r.error) setErreur(r.error.message);
        else {
          const pts = (r.data || []) as Point[];
          const pointIds = pts.map(p=>p.id);
          const links = pointIds.length ? await supabase.from("liaisons_electriques").select("id,commande_id,recepteur_id,type_liaison").or(`commande_id.in.(${pointIds.join(",")}),recepteur_id.in.(${pointIds.join(",")})`) : {data:[],error:null};
          if (!active) return;
          if (links.error) setErreur(links.error.message);
          setLiaisons(links.data || []);
          setDdrs(d.data || []); setCircuits(rows); setPoints(pts);
        }
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [coffret, revision]);
  async function sauverContenu(cid:string,pts:Point[]){
    if(adding)return;setAdding(true);setErreur("");
    try{await enregistrerContenu(supabase,cid,pts.map(p=>({id:p.id,numero:p.numero,type_point:p.type_point,alimente_par:p.alimente_par??null})),brouillon);setOuvertC(null);setLoading(true);setRevision(v=>v+1);}
    catch(e){setErreur("Enregistrement du contenu impossible : "+(e as Error).message);}
    finally{setAdding(false);}
  }
  const diagnostic = inspectUnifilaire(ddrs,circuits,points);
  const projet = chantiers.find(c => c.id === chantier);
  const tableau = coffrets.find(c => c.id === coffret);
  return <div className="min-h-screen bg-slate-100 text-slate-900 print:bg-white">
    <style>{`@page { size: ${format} ${orientation}; margin: 10mm; } @media print { main { max-width: none !important; padding: 0 !important; } .ep-schema-layout{display:block!important} .ep-schema-sheet{padding:0!important;border:0!important} .ep-circuit svg{break-inside:avoid;max-width:100%;} .ep-auto-schema{min-width:0!important;max-width:100%;break-inside:avoid} .ep-circuit{break-inside:auto} .ep-circuit > svg{max-height:24mm} }`}</style><main className="max-w-[1400px] mx-auto min-w-0 p-3 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 print:hidden"><div className="min-w-0"><h1 className="text-2xl font-bold">Schéma unifilaire</h1><p className="hidden text-slate-500 sm:block">Circuits, équipements et associations de commande</p></div><div className="flex flex-wrap gap-2"><Link className="border rounded p-2" href={chantierHref("/plan",chantier)}>Plan de position</Link><button disabled={!coffret || loading} onClick={()=>{setLoading(true);setRevision(v=>v+1);}} className="border rounded p-2 disabled:opacity-50">Actualiser</button><select aria-label="Format papier" value={format} onChange={e=>setFormat(e.target.value)} className="border rounded p-2"><option>A4</option><option>A3</option></select><select aria-label="Orientation" value={orientation} onChange={e=>setOrientation(e.target.value)} className="border rounded p-2"><option value="landscape">Paysage</option><option value="portrait">Portrait</option></select><button disabled={loading || adding || !coffret || !!erreur} onClick={() => window.print()} className="bg-yellow-400 rounded-lg px-4 py-3 font-bold disabled:opacity-50">Imprimer / PDF</button></div></div>
      <div className="grid grid-cols-1 gap-3 bg-white rounded-xl p-4 my-4 sm:grid-cols-2 sm:gap-4 print:hidden">
        <label>Installateur<input className="block w-full border rounded p-2" value={installateur} onChange={e=>setInstallateur(e.target.value)} placeholder="Nom ou entreprise"/></label><label className="flex items-center gap-2"><input type="checkbox" checked={compact} onChange={e=>setCompact(e.target.checked)}/> Présentation compacte</label>
        <label>Chantier<select className="block w-full border rounded p-2" value={chantier} onChange={e => {setErreur("");setCoffret("");setCoffrets([]);setDdrs([]);setCircuits([]);setPoints([]);setLiaisons([]);setChantier(e.target.value);}}><option value="">Sélectionner un chantier</option>{chantiers.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
        <label>Coffret<select className="block w-full border rounded p-2" value={coffret} onChange={e => {setErreur("");setDdrs([]);setCircuits([]);setPoints([]);setLiaisons([]);setLoading(true);setCoffret(e.target.value);}}>{coffrets.map(c => <option key={c.id} value={c.id}>{nomCoffret(c.nom)}</option>)}</select></label>
      </div>
      <section className="print:hidden rounded-xl bg-white p-4 my-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Contenu des circuits</h2><Link className="text-sm text-blue-700 underline" href={chantierHref("/coffrets",chantier)}>Créer / modifier les protections</Link></div>
        <p className="mb-2 text-xs text-slate-500">Indiquez ce qui est raccordé à chaque circuit : le schéma se met à jour tout seul, les points étant câblés dans l’ordre.</p>
        {!circuits.length && <p className="text-sm text-slate-500">Aucun circuit dans ce coffret.</p>}
        {circuits.map(c=>{const pts=points.filter(p=>p.circuit_id===c.id);const txt=Object.entries(compter(pts.map(p=>({type_point:p.type_point})))).map(([t,n])=>`${n} × ${t}`).join(" · ")||"Vide";const ouvert=ouvertC===c.id;
          return <div key={c.id} className="border-t py-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><b>{c.repere} · {c.nom}</b><p className="text-sm text-slate-600">{txt}</p></div>
              <button type="button" className="rounded border px-3 py-1.5 text-sm font-medium" onClick={()=>{if(ouvert){setOuvertC(null);return;}setOuvertC(c.id);setBrouillon(compter(pts.map(p=>({type_point:p.type_point}))));}}>{ouvert?"Fermer":"Modifier"}</button></div>
            {ouvert&&<div className="mt-2 rounded-lg border bg-slate-50 p-3"><ContenuCircuit valeur={brouillon} typeCircuit={c.type_circuit||""} desactive={adding} onChange={setBrouillon}/>
              <div className="mt-3 flex gap-2"><button type="button" disabled={adding} className="rounded bg-yellow-400 px-4 py-2 font-semibold disabled:opacity-50" onClick={()=>void sauverContenu(c.id,pts)}>{adding?"Enregistrement…":"Enregistrer"}</button><button type="button" className="rounded border px-4 py-2" onClick={()=>setOuvertC(null)}>Annuler</button></div></div>}
          </div>;})}
        <Link className="mt-2 inline-block text-sm text-blue-700 underline" href={chantierHref("/points",chantier)}>Modifier les fiches de points existantes</Link>
      </section>
      {erreur && <p className="text-red-700">{erreur}</p>}
      <div className="ep-schema-layout grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">{loading ? <p>Chargement…</p> : !coffret ? <p>Aucun coffret sélectionné.</p> : <section className="ep-schema-sheet bg-white border rounded-xl p-3 md:p-6 overflow-x-auto print:overflow-visible print:border-0">
        <h2 className="text-xl font-bold">{projet?.nom} — {nomCoffret(tableau?.nom||"")}</h2><p>{projet?.adresse}</p><p>Alimentation déclarée : {tableau?.alimentation || projet?.alimentation}</p>
        <p className="my-4 border border-amber-400 p-3 text-sm">Simplicité 07 — Protections et chaînage des points selon raccordements déclarés ; pointillés = chaînage non déclaré. Symboles non validés RGIE. Ne pas utiliser pour réception.</p>
        <div className="my-4 rounded border border-slate-300 p-3 text-sm" style={{breakInside:"avoid"}}><b>Contrôle des données encodées (hors RGIE)</b><p>{diagnostic.differentiels} différentiels · {diagnostic.circuits} circuits · {diagnostic.fiches} fiches de points</p>{diagnostic.warnings.length ? <ul className="list-disc pl-5 text-amber-900">{diagnostic.warnings.map(w=><li key={w}>{w}</li>)}</ul> : <p>Aucune anomalie détectée par ces contrôles de données. Ne vaut pas validation électrique.</p>}</div>
        <ControlesRgie entree={{ddrs,circuits,points}}/>
        <Atelier catalogue={equipements} coffretId={coffret} onChanged={()=>setRevision(v=>v+1)} ddrs={ddrs} circuits={circuits} points={points} drop={(id,type)=>void ajouterPoints(id,type,1)} detail={!compact} cartouche={{adresse:[projet?.nom,projet?.adresse].filter(Boolean).join(" — "),installateur,alimentation:tableau?.alimentation||projet?.alimentation||undefined}}/>
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 print:hidden"><p className="mb-1 text-sm font-semibold text-slate-700">Décrire l’installation en une phrase</p>
          <textarea className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm" rows={2} maxLength={1500} value={texteIA} onChange={e=>setTexteIA(e.target.value)} placeholder="Ex. Maison de 3 chambres, cuisine équipée, four et lave-linge, une pièce de bureau…"/>
          <div className="mt-2 flex flex-wrap items-center gap-2"><button type="button" disabled={!chantier||!texteIA.trim()} className="rounded-lg bg-yellow-400 px-4 py-2 text-sm font-semibold disabled:opacity-50" onClick={()=>{window.location.href=chantierHref("/generateur",chantier)+"&q="+encodeURIComponent(texteIA.trim());}}>✨ Préparer avec l’IA →</button><span className="text-xs text-slate-500">Ouvre le Générateur avec ton texte : tu vérifies l’aperçu avant tout enregistrement (coffret vide uniquement).</span></div></div>
        {liaisons.length>0&&<div className="mt-3 text-xs"><b>Associations déclarées (non tracées)</b>{liaisons.map(l=>{const ref=(id:string)=>{const p=points.find(p=>p.id===id);return p?pointReference(circuits.find(c=>c.id===p.circuit_id)?.repere,p.numero):"Autre coffret";};return <p key={l.id}>{ref(l.commande_id)} → {ref(l.recepteur_id)} · {l.type_liaison}</p>;})}</div>}
        {!ddrs.length && !circuits.length && <p>Ce coffret est vide.</p>}
        <div className="mt-6 border border-slate-700 p-3 text-sm" style={{breakInside:"avoid"}}><b>ELECPLAN — SCHÉMA DE TRAVAIL</b><div>Chantier : {projet?.nom} · Coffret : {nomCoffret(tableau?.nom||"")}</div><div>Adresse : {projet?.adresse}</div><div>Simplicité 06 · Format {format} {orientation==="landscape"?"paysage":"portrait"} · Date : {new Date().toLocaleDateString("fr-BE")}</div><div>Auteur / installateur : {installateur || "à compléter"}</div></div>
      </section>}<aside className="hidden lg:block print:hidden bg-white rounded-xl p-3 self-start sticky top-2"><h2 className="font-bold">Bibliothèque</h2><p className="text-xs mb-2">Glisser sur un circuit</p>{equipements.map(t=><button key={t} draggable={!adding&&!loading} onDragStart={e=>{e.dataTransfer.setData("application/elecplan-equipement",t);e.dataTransfer.effectAllowed="copy";}} className="block w-full text-left border rounded p-2 mb-1 cursor-grab"><span className="flex items-center gap-2"><SymboleRgie type={t}/>{t}</span></button>)}</aside></div>
    </main>
  </div>;
}
