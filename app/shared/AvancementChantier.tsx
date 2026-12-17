"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { chantierHref } from "@/lib/chantier-context";

type Etape = { label: string; ok: boolean; detail?: string; href: string; action: string };

// Avancement calculé uniquement à partir de ce qui est réellement encodé (aucune case cochée à la main).
export default function AvancementChantier({ chantierId }: { chantierId: string }) {
  const [etapes, setEtapes] = useState<Etape[] | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => {
    let actif = true; setEtapes(null); setErreur("");
    void (async () => {
      try {
        const [d, c, f] = await Promise.all([
          supabase.from("devis").select("statut").eq("chantier_id", chantierId),
          supabase.from("coffrets").select("id").eq("chantier_id", chantierId),
          supabase.from("factures").select("statut").eq("chantier_id", chantierId),
        ]);
        const e1 = d.error || c.error || f.error; if (e1) throw e1;
        const coffretIds = (c.data || []).map(x => x.id as string);
        let circuitIds: string[] = [];
        if (coffretIds.length) { const r = await supabase.from("circuits").select("id").in("coffret_id", coffretIds); if (r.error) throw r.error; circuitIds = (r.data || []).map(x => x.id as string); }
        let avecPoints = 0;
        if (circuitIds.length) { const r = await supabase.from("points_electriques").select("circuit_id").in("circuit_id", circuitIds); if (r.error) throw r.error; avecPoints = new Set((r.data || []).map(x => x.circuit_id as string)).size; }
        const devis = (d.data || []).map(x => x.statut as string), factures = (f.data || []).map(x => x.statut as string);
        const liste: Etape[] = [
          { label: "Devis créé", ok: devis.length > 0, href: chantierHref("/devis", chantierId), action: "Créer le devis" },
          { label: "Devis envoyé", ok: devis.some(s => ["Envoyé", "Accepté", "Refusé"].includes(s)), href: chantierHref("/devis", chantierId), action: "Ouvrir les devis" },
          { label: "Devis accepté", ok: devis.includes("Accepté"), href: chantierHref("/devis", chantierId), action: "Ouvrir les devis" },
          { label: "Coffret créé", ok: coffretIds.length > 0, href: chantierHref("/coffrets", chantierId), action: "Créer le coffret" },
          { label: "Circuits encodés", ok: circuitIds.length > 0, detail: circuitIds.length ? `${circuitIds.length} circuit(s)` : undefined, href: chantierHref("/coffrets", chantierId), action: "Encoder les circuits" },
          { label: "Contenu des circuits", ok: circuitIds.length > 0 && avecPoints === circuitIds.length, detail: circuitIds.length ? `${avecPoints}/${circuitIds.length} circuit(s) renseigné(s)` : undefined, href: chantierHref("/unifilaire", chantierId), action: "Renseigner le contenu" },
          { label: "Facture créée", ok: factures.length > 0, href: "/factures", action: "Ouvrir les factures" },
          { label: "Facture émise", ok: factures.includes("Émise"), href: "/factures", action: "Ouvrir les factures" },
        ];
        if (actif) setEtapes(liste);
      } catch (e) { if (actif) setErreur((e as Error).message); }
    })();
    return () => { actif = false; };
  }, [chantierId]);

  if (erreur) return <p role="alert" className="mb-6 text-sm text-red-700">Avancement indisponible : {erreur}</p>;
  if (!etapes) return <p className="mb-6 text-sm text-slate-500">Calcul de l’avancement…</p>;
  const faites = etapes.filter(e => e.ok).length, suivante = etapes.find(e => !e.ok);
  return <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-bold">Avancement</h3><span className="text-sm font-semibold text-slate-600">{faites}/{etapes.length} étapes</span></div>
    <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-yellow-400" style={{ width: `${Math.round(100 * faites / etapes.length)}%` }} /></div>
    <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">{etapes.map(e => <li key={e.label} className="flex items-center gap-2 py-1 text-sm">
      <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${e.ok ? "bg-green-600 text-white" : "border border-slate-300 text-transparent"}`}>✓</span>
      <span className={e.ok ? "text-slate-900" : "text-slate-500"}>{e.label}{e.detail ? <span className="text-slate-500"> · {e.detail}</span> : null}</span>
      <span className="sr-only">{e.ok ? "fait" : "à faire"}</span>
    </li>)}</ul>
    {suivante && <Link href={suivante.href} className="mt-4 inline-block rounded-lg bg-yellow-400 px-4 py-2 text-sm font-semibold">Prochaine étape : {suivante.action} →</Link>}
  </section>;
}
