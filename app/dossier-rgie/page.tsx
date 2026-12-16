"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { chantierHref } from "@/lib/chantier-context";
import Schema from "../unifilaire/Schema";
import { evaluerRegles, resume } from "@/lib/regles-rgie";
import { inspectUnifilaire } from "@/lib/unifilaire-check";
import { decouperPlanches } from "@/lib/planches";
import { lignesCircuits, lignesDifferentiels, lignesPoints } from "@/lib/dossier";
import type { DossierPdf } from "@/lib/dossier-pdf";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Chantier = { id: string; nom: string; client: string | null; adresse: string | null; alimentation: string | null; type_installation: string | null };
type Bloc = { coffret: any; ddrs: any[]; circuits: any[]; points: any[] };
const etat = { ok: "OK", alerte: "ALERTE", incomplet: "Incomplet", manuel: "À vérifier" } as const;

export default function DossierRgie() {
  const [aideIphone, setAideIphone] = useState(false);
  const [export_, setExport] = useState(false);
  const [erreurPdf, setErreurPdf] = useState("");
  const [chantier, setChantier] = useState<Chantier | null>(null);
  const [blocs, setBlocs] = useState<Bloc[]>([]);
  const [inst, setInst] = useState<any>({});
  const [profil, setProfil] = useState<"neuf" | "existant" | "inconnu">("neuf");
  const [erreur, setErreur] = useState("");
  const [loading, setLoading] = useState(true);
  const [id, setId] = useState("");

  useEffect(() => {
    let actif = true;
    void (async () => {
      try {
        const cid = new URLSearchParams(location.search).get("chantier") || "";
        setId(cid);
        const u = await supabase.auth.getUser();
        if (!u.data.user) { window.location.href = "/login"; return; }
        if (!cid) { setErreur("Ouvrez ce dossier depuis un chantier."); return; }
        const ch = await supabase.from("chantiers").select("id,nom,client,adresse,alimentation,type_installation").eq("id", cid).eq("user_id", u.data.user.id).maybeSingle();
        if (ch.error) throw ch.error; if (!ch.data) throw new Error("Chantier introuvable.");
        const pe = await supabase.from("parametres_entreprise").select("donnees").eq("user_id", u.data.user.id).maybeSingle();
        const cf = await supabase.from("coffrets").select("*").eq("chantier_id", cid).order("nom");
        if (cf.error) throw cf.error;
        const out: Bloc[] = [];
        for (const coffret of cf.data || []) {
          const [d, c] = await Promise.all([
            supabase.from("differentiels").select("*").eq("coffret_id", coffret.id).order("position"),
            supabase.from("circuits").select("*").eq("coffret_id", coffret.id).order("position"),
          ]);
          if (d.error || c.error) throw d.error || c.error;
          const rows = c.data || [];
          const p = rows.length ? await supabase.from("points_electriques").select("id,circuit_id,numero,type_point,nom,piece,quantite,alimente_par").in("circuit_id", rows.map((x: any) => x.id)).order("numero") : { data: [], error: null };
          if (p.error) throw p.error;
          out.push({ coffret, ddrs: d.data || [], circuits: rows, points: p.data || [] });
        }
        if (!actif) return;
        setChantier(ch.data as Chantier); setInst((pe.data?.donnees as any) || {}); setBlocs(out);
      } catch (e) { if (actif) setErreur((e as Error).message); }
      finally { if (actif) setLoading(false); }
    })();
    return () => { actif = false; };
  }, []);

  async function telecharger() {
    if (!chantier) return;
    setExport(true); setErreurPdf("");
    try {
      const { genererPdf, rasteriser, livrerPdf, nomFichierDossier } = await import("@/lib/dossier-pdf");
      const coffrets: DossierPdf["coffrets"] = [];
      for (const { coffret, ddrs, circuits, points } of blocs) {
        const regles = evaluerRegles({ ddrs, circuits, points }, profil);
        const svgs = Array.from(document.querySelectorAll(`[data-coffret="${coffret.id}"] svg.ep-auto-schema`)) as SVGSVGElement[];
        const schemas = [];
        for (const s of svgs) schemas.push(await rasteriser(s));
        coffrets.push({
          nom: nomCoffret(coffret.nom), emplacement: coffret.emplacement || "", alimentation: coffret.alimentation || chantier.alimentation || "",
          differentiels: lignesDifferentiels(ddrs, circuits), circuits: lignesCircuits(ddrs, circuits, points), points: lignesPoints(circuits, points),
          regles: regles.map(x => ({ etat: etat[x.etat], titre: x.titre, detail: x.detail, reference: x.reference })), resume: resume(regles),
          avertissements: inspectUnifilaire(ddrs, circuits, points).warnings, schemas,
        });
      }
      const doc = genererPdf({
        titre: chantier.nom, adresse: chantier.adresse || "", client: chantier.client || "",
        nature: (profil === "neuf" ? "Installation neuve" : profil === "existant" ? "Installation existante" : "à préciser") + (chantier.type_installation ? ` (${chantier.type_installation})` : ""),
        alimentation: chantier.alimentation || blocs[0]?.coffret?.alimentation || "",
        installateur: [installateur, adresseInst, inst.bce ? `BCE : ${inst.bce}` : "", inst.telephone ? `Tél. : ${inst.telephone}` : ""].filter(Boolean).join("\n"),
        date: new Date().toLocaleDateString("fr-BE"), coffrets,
      });
      await livrerPdf(doc, nomFichierDossier(chantier.nom));
    } catch (e) { setErreurPdf((e as Error).message || "Échec de la création du PDF."); }
    finally { setExport(false); }
  }

  const installateur = inst.nom_commercial || inst.nom || "";
  const adresseInst = [inst.adresse, [inst.code_postal, inst.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const nomCoffret = (n: string) => n.replace(/coffret principale\b/gi, m => m.slice(0, -1));
  const th = "border border-slate-400 bg-slate-100 px-2 py-1 text-left";
  const td = "border border-slate-300 px-2 py-1 align-top";

  return <div className="min-h-screen bg-slate-100 text-slate-900 print:bg-white">
    <style>{`@page { size: A4 landscape; margin: 10mm; } @media print { .ep-auto-schema{min-width:0 !important;width:100% !important;height:auto !important;max-height:182mm} .dos-page{break-after:page} .dos-page:last-child{break-after:auto} table{break-inside:auto} tr{break-inside:avoid} }`}</style>
    <div className="print:hidden flex flex-wrap items-center gap-3 bg-slate-900 p-4 text-white">
      <b>Dossier électrique</b>
      <label className="flex items-center gap-2 text-sm">Installation <select className="rounded p-1 text-slate-900" value={profil} onChange={e => setProfil(e.target.value as any)}><option value="neuf">Neuve</option><option value="existant">Existante</option><option value="inconnu">Inconnue</option></select></label>
      <button disabled={loading || !!erreur || export_} onClick={() => void telecharger()} className="rounded bg-emerald-400 px-4 py-2 font-bold text-slate-900 disabled:opacity-50">{export_ ? "Création du PDF…" : "⬇ Télécharger le PDF"}</button>
      <button disabled={loading || !!erreur} onClick={() => { try { window.print(); } catch {} setAideIphone(true); }} className="rounded bg-yellow-400 px-4 py-2 font-bold text-slate-900 disabled:opacity-50">Imprimer</button>
      <span className="text-xs text-slate-300">« Télécharger le PDF » crée le fichier directement (marche aussi sur téléphone). « Imprimer » : A4 paysage.</span>
      {erreurPdf && <span role="alert" className="w-full rounded bg-red-700 p-3 text-sm text-white">PDF impossible : {erreurPdf}</span>}
      {aideIphone && <span className="w-full rounded bg-slate-700 p-3 text-sm text-white print:hidden">📱 Sur iPhone : si rien ne s’ouvre, ouvrez cette page dans <b>Safari</b> (bouton ⋯ puis « Ouvrir dans Safari »), touchez <b>Partager</b>, puis <b>Imprimer</b>. Dans l’aperçu, écartez deux doigts sur la page pour obtenir le PDF, puis <b>Partager</b> pour l’enregistrer.</span>}
      <Link className="ml-auto underline" href={chantierHref("/dossier", id)}>← Retour au chantier</Link>
    </div>
    <main className="mx-auto max-w-[1200px] p-6 print:max-w-none print:p-0">
      {loading ? <p>Chargement…</p> : erreur ? <p className="text-red-700">{erreur}</p> : chantier && <>
        <section className="dos-page rounded-xl bg-white p-10 print:p-0">
          <p className="text-sm uppercase tracking-widest text-slate-500">Dossier de l’installation électrique</p>
          <h1 className="mt-2 text-3xl font-bold">{chantier.nom}</h1>
          <table className="mt-8 w-full max-w-2xl border-collapse text-sm"><tbody>
            <tr><td className={td + " w-48 font-semibold"}>Adresse de l’installation</td><td className={td}>{chantier.adresse || "à compléter"}</td></tr>
            <tr><td className={td + " font-semibold"}>Maître d’ouvrage / client</td><td className={td}>{chantier.client || "à compléter"}</td></tr>
            <tr><td className={td + " font-semibold"}>Nature de l’installation</td><td className={td}>{profil === "neuf" ? "Installation neuve" : profil === "existant" ? "Installation existante" : "à préciser"}{chantier.type_installation ? ` (${chantier.type_installation})` : ""}</td></tr>
            <tr><td className={td + " font-semibold"}>Alimentation</td><td className={td}>{chantier.alimentation || blocs[0]?.coffret?.alimentation || "à compléter"}</td></tr>
            <tr><td className={td + " font-semibold"}>Installateur</td><td className={td}>{installateur || "à compléter"}{adresseInst ? <><br />{adresseInst}</> : null}{inst.bce ? <><br />BCE : {inst.bce}</> : null}{inst.telephone ? <><br />Tél. : {inst.telephone}</> : null}</td></tr>
            <tr><td className={td + " font-semibold"}>Date d’édition</td><td className={td}>{new Date().toLocaleDateString("fr-BE")}</td></tr>
            <tr><td className={td + " font-semibold"}>Coffrets</td><td className={td}>{blocs.length ? blocs.map(b => nomCoffret(b.coffret.nom)).join(", ") : "aucun"}</td></tr>
          </tbody></table>
          <div className="mt-8 max-w-2xl rounded border-2 border-amber-500 p-4 text-sm">
            <b>Document de travail — non validé pour contrôle.</b>
            <p>Ce dossier est généré à partir des données encodées dans ElecPlan. Les contrôles RGIE sont indicatifs (sources secondaires, à confirmer au Livre 1 RGIE) et ne remplacent ni la vérification de l’installateur, ni la visite de l’organisme agréé. Les symboles sont à valider.</p>
          </div>
          <div className="mt-6 text-sm"><b>Contenu :</b> pour chaque coffret — tableau des protections et circuits, schéma unifilaire, liste des points, contrôles RGIE indicatifs.</div>
        </section>
        {blocs.map(({ coffret, ddrs, circuits, points }) => {
          const nom = nomCoffret(coffret.nom);
          const regles = evaluerRegles({ ddrs, circuits, points }, profil); const r = resume(regles);
          const diag = inspectUnifilaire(ddrs, circuits, points); const planches = decouperPlanches<any, any>(ddrs, circuits, 10);
          const lc = lignesCircuits(ddrs, circuits, points); const ld = lignesDifferentiels(ddrs, circuits); const lp = lignesPoints(circuits, points);
          return <div key={coffret.id}>
            <section className="dos-page mt-6 rounded-xl bg-white p-8 print:mt-0 print:p-0">
              <h2 className="text-xl font-bold">Coffret « {nom} » — protections et circuits</h2>
              <p className="text-sm text-slate-600">{coffret.emplacement ? `Emplacement : ${coffret.emplacement} · ` : ""}Alimentation : {coffret.alimentation || chantier.alimentation || "non renseignée"}</p>
              <h3 className="mt-4 font-semibold">Différentiels</h3>
              <table className="mt-1 w-full border-collapse text-xs"><thead><tr><th className={th}>Nom</th><th className={th}>Caractéristiques</th><th className={th}>Amont</th><th className={th}>Circuits</th></tr></thead><tbody>
                {ld.length ? ld.map(d => <tr key={d.id}><td className={td}>{d.nom}</td><td className={td}>{d.caracteristiques}</td><td className={td}>{d.amont}</td><td className={td}>{d.nbCircuits}</td></tr>) : <tr><td className={td} colSpan={4}>Aucun différentiel encodé.</td></tr>}
              </tbody></table>
              <h3 className="mt-4 font-semibold">Circuits</h3>
              <table className="mt-1 w-full border-collapse text-xs"><thead><tr><th className={th}>Rep.</th><th className={th}>Circuit</th><th className={th}>Type</th><th className={th}>Protection</th><th className={th}>Câble</th><th className={th}>Différentiel</th><th className={th}>Contenu</th><th className={th}>Socles</th></tr></thead><tbody>
                {lc.length ? lc.map(c => <tr key={c.id}><td className={td + " font-bold"}>{c.repere}</td><td className={td}>{c.nom}</td><td className={td}>{c.type}</td><td className={td}>{c.protection}</td><td className={td}>{c.cable}</td><td className={td}>{c.differentiel}</td><td className={td}>{c.contenu}</td><td className={td}>{c.socles || ""}</td></tr>) : <tr><td className={td} colSpan={8}>Aucun circuit encodé.</td></tr>}
              </tbody></table>
            </section>
            <section data-coffret={coffret.id} className="dos-page mt-6 rounded-xl bg-white p-4 print:mt-0 print:p-0">
              {planches.map((pl, i) => <div key={i} className={i < planches.length - 1 ? "dos-page" : ""}><Schema ddrs={pl.ddrs} circuits={pl.circuits} points={points.filter((p: any) => pl.circuits.some((c: any) => c.id === p.circuit_id))} detail cartouche={{ adresse: [chantier.nom, chantier.adresse].filter(Boolean).join(" — "), installateur, alimentation: coffret.alimentation || chantier.alimentation || undefined, planche: `p. ${i + 1}/${planches.length}` }} /></div>)}
            </section>
            <section className="dos-page mt-6 rounded-xl bg-white p-8 print:mt-0 print:p-0">
              <h2 className="text-xl font-bold">Coffret « {nom} » — points et contrôles</h2>
              <h3 className="mt-3 font-semibold">Liste des points</h3>
              <table className="mt-1 w-full border-collapse text-xs"><thead><tr><th className={th}>Réf.</th><th className={th}>Circuit</th><th className={th}>Type</th><th className={th}>Pièce</th><th className={th}>Nom</th></tr></thead><tbody>
                {lp.length ? lp.map(p => <tr key={p.id}><td className={td + " font-bold"}>{p.ref}</td><td className={td}>{p.circuit}</td><td className={td}>{p.type}</td><td className={td}>{p.piece}</td><td className={td}>{p.nom}</td></tr>) : <tr><td className={td} colSpan={5}>Aucun point encodé.</td></tr>}
              </tbody></table>
              <h3 className="mt-5 font-semibold">Contrôles RGIE indicatifs — {r.ok} OK · {r.alerte} alerte(s) · {r.incomplet} incomplet(s) · {r.manuel} à vérifier</h3>
              <p className="text-xs text-slate-600">Sources secondaires (livre blanc Vinçotte, extrait publié par Volta) : à confirmer au Livre 1 RGIE (éd. 2026). Aide à la vérification, pas une certification.</p>
              <table className="mt-1 w-full border-collapse text-xs"><thead><tr><th className={th}>État</th><th className={th}>Règle</th><th className={th}>Détail</th><th className={th}>Référence</th></tr></thead><tbody>
                {regles.map((x, i) => <tr key={i}><td className={td + (x.etat === "alerte" ? " font-bold text-red-700" : "")}>{etat[x.etat]}</td><td className={td}>{x.titre}</td><td className={td}>{x.detail}</td><td className={td}>{x.reference}</td></tr>)}
              </tbody></table>
              {diag.warnings.length > 0 && <><h3 className="mt-4 font-semibold">Données à compléter</h3><ul className="list-disc pl-5 text-xs">{diag.warnings.map(w => <li key={w}>{w}</li>)}</ul></>}
            </section>
          </div>;
        })}
        {!blocs.length && <p className="mt-6 rounded bg-white p-6">Ce chantier n’a pas encore de coffret.</p>}
      </>}
    </main>
  </div>;
}
