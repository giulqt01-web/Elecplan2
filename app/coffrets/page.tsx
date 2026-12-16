"use client";
import { CATALOGUE, TYPES_CATALOGUE, compter, nombreSocles, verifierContenu, planSynchro, type Composition, type PointC } from "@/lib/composition";
import { nextReference } from "@/lib/schema-layout";
import { verifierCalibre, type ProfilRGIE, type EtatRGIE } from "@/lib/rgie";
import { scopeChantiers, initialChantier } from "@/lib/chantier-context";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

type Chantier = {
  id: string;
  nom: string;
  alimentation: string | null;
};

type Coffret = {
  id: string;
  chantier_id: string;
  nom: string;
  emplacement: string | null;
  alimentation: string | null;
  nombre_rangees: number;
  modules_par_rangee: number;
};

type Protection = {
  id: string; coffret_id: string; nom: string; calibre: number;
  poles: number; position: number; largeur_modules: number;
  sensibilite?: number; type?: string; repere?: string; courbe?: string;
  parent_id?: string | null; arrivee_generale?: boolean | null; differentiel_id?: string | null; section?: number | null;
  type_circuit?: string; type_cable?: string;
};
type Appareil = Protection & { genre: "differentiels" | "circuits" };


function AssistantRGIE({ appareils }: { appareils: Appareil[] }) {
  const [profil, setProfil] = useState<ProfilRGIE>("inconnu");
  type Etat = EtatRGIE;
  const resultats: { titre: string; detail: string; etat: Etat }[] = [];
  const add = (titre: string, detail: string, etat: Etat) => resultats.push({ titre, detail, etat });
  const dd = appareils.filter(a => a.genre === "differentiels");
  const circuits = appareils.filter(a => a.genre === "circuits");
  if (profil === "neuf") {
    const racines = dd.filter(d => d.arrivee_generale);
    add("Protection à l’origine", racines.length === 1 && Number(racines[0].sensibilite) > 0 && Number(racines[0].sensibilite) <= 300 ? "Sensibilité renseignée ≤ 300 mA. Vérifier le raccordement réel et le calibre amont." : "Vérifier la protection à l’origine de l’installation (maximum 300 mA). Plusieurs départs ou coffrets nécessitent une analyse globale.", racines.length === 1 && Number(racines[0].sensibilite) > 0 && Number(racines[0].sensibilite) <= 300 ? "ok" : "incomplet");
  }
  for (const c of circuits) {
    const nom = `${c.repere || "?"} — ${c.nom}`;
    const vus = new Set<string>();
    let lien = c.differentiel_id;
    let sensible = false;
    let complet = !!lien;
    let arrivee = false;
    while (lien) {
      const d = dd.find(x => x.id === lien);
      if (!d || vus.has(lien)) { complet = false; break; }
      vus.add(lien);
      if (Number(d.sensibilite) > 0 && Number(d.sensibilite) <= 30) sensible = true;
      if (d.arrivee_generale) { arrivee = true; break; }
      lien = d.parent_id;
    }
    if (!arrivee) complet = false;
    add(nom + " : raccordement", complet ? "Chaîne de différentiels renseignée dans ce coffret." : "Renseigner ou vérifier la chaîne de protection amont.", complet ? "ok" : "incomplet");
    const controle = verifierCalibre(c, profil);
    add(nom + " : " + controle.titre, controle.detail + " — " + controle.reference, controle.etat);
    if (profil !== "neuf") continue;
    if (["Prises", "Mixte"].includes(c.type_circuit || "")) {
      add(nom + " : protection 30 mA", sensible ? "Protection ≤ 30 mA présente dans la chaîne déclarée." : "Vérifier la nécessité et la présence d’un différentiel ≤ 30 mA selon la destination des prises. RGIE 4.2.4.3.b.", sensible ? "ok" : "incomplet");
    }
    add(nom + " : dimensionnement", `Section : ${c.section || "non renseignée"} mm² ; calibre : ${c.calibre} A. Vérifier section, mode de pose et courant admissible selon le Livre 1.`, "incomplet");
  }
  if (profil === "neuf") {
    for (const d of dd.filter(x => Number(x.sensibilite) > 0 && Number(x.sensibilite) <= 30)) {
      const n = circuits.filter(c => c.differentiel_id === d.id).length;
      add(d.nom + " : départs directs", `${n} circuit(s) direct(s). Vérifier la limite applicable et les éventuels départs indirects.`, "incomplet");
    }
  }
  add("Vérifications complémentaires", "Terre, mesures, pouvoir de coupure, calibre amont, points de prises, circuits spécialisés et dérogations non évalués.", "manuel");
  return <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <h3 className="text-xl font-bold">Assistant RGIE belge — V0.6</h3>
    <p className="mt-2 text-sm text-slate-600">Précontrôle partiel du coffret. Aucun verdict de conformité de l’installation.</p>
    <label className="mt-4 block text-sm font-medium">Profil réglementaire<select className="mt-2 block w-full rounded border border-slate-300 p-2" value={profil} onChange={e => setProfil(e.target.value as ProfilRGIE)}><option value="inconnu">À déterminer / autre installation</option><option value="neuf">Installation domestique neuve — référentiel actuel</option><option value="existant">Installation existante / dérogations à examiner</option></select></label>
    <div className="my-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">{([ ["ok", "Critères satisfaits"], ["alerte", "Anomalies"], ["incomplet", "Informations manquantes"], ["manuel", "Contrôles manuels"] ] as const).map(([etat, label]) => <div key={etat} className="rounded bg-slate-100 p-3"><strong className="block text-xl">{resultats.filter(r=>r.etat===etat).length}</strong>{label}</div>)}</div>
    {resultats.map((r,i)=><div key={i} className="mb-2 rounded border p-3 text-sm"><strong className={r.etat==="ok"?"text-green-700":r.etat==="alerte"?"text-red-700":"text-amber-800"}>{r.etat==="ok"?"OK partiel":r.etat==="alerte"?"Anomalie":r.etat==="manuel"?"Contrôle manuel":"À vérifier"} — {r.titre}</strong><p className="mt-1 text-slate-600">{r.detail}</p></div>)}
    <a className="text-sm text-blue-700 underline" target="_blank" rel="noreferrer" href="https://economie.fgov.be/sites/default/files/Files/Publications/files/RGIE-Annexe-Livre-1-Installations-a-basse-tenstion-et-a-tres-basse-tension-2026.pdf">SPF Économie — RGIE Livre 1</a>
  </section>;
}

export default function CoffretsPage() {
  const router = useRouter();

  const [chantiers, setChantiers] = useState<Chantier[]>([]);
  const [coffrets, setCoffrets] = useState<Coffret[]>([]);
  const [chantierId, setChantierId] = useState("");
  const [coffretId, setCoffretId] = useState("");
  const [modal, setModal] = useState(false);

  const [nom, setNom] = useState("");
  const [emplacement, setEmplacement] = useState("");
  const [alimentation, setAlimentation] = useState("Monophasé 230 V");
  const [rangees, setRangees] = useState(3);
  const [modules, setModules] = useState(18);

  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(true);
  const [saving, setSaving] = useState(false);

  const coffret = coffrets.find((c) => c.id === coffretId);

  useEffect(() => {
    async function initialiser() {
      const { data: auth } = await supabase.auth.getUser();

      if (!auth.user) {
        router.replace("/login");
        return;
      }

      const { data, error } = await supabase
        .from("chantiers")
        .select("id, nom, alimentation")
        .eq("user_id", auth.user.id)
        .order("nom");

      if (error) {
        setErreur(error.message);
      } else {
        setChantiers(scopeChantiers(data || [],window.location.search));

        const initial = initialChantier(data || [], window.location.search);
        if (initial) {
          setChantierId(initial.id);
          setAlimentation(
            initial.alimentation || "Monophasé 230 V"
          );
        }
      }

      setChargement(false);
    }

    initialiser();
  }, [router]);

  useEffect(() => {
    let actif = true;

    async function chargerCoffrets() {
      if (!chantierId) return;

      const { data, error } = await supabase
        .from("coffrets")
        .select("*")
        .eq("chantier_id", chantierId)
        .order("created_at");

      if (!actif) return;

      if (error) {
        setErreur(error.message);
      } else {
        setCoffrets(data || []);
        setCoffretId(data?.[0]?.id || "");
      }
    }

    chargerCoffrets();

    return () => {
      actif = false;
    };
  }, [chantierId]);

  async function creerCoffret(e: React.FormEvent) {
    e.preventDefault();

    if (!chantierId || !nom.trim() || saving) return;

    setSaving(true);
    setErreur("");
    setMessage("");

    const { data, error } = await supabase
      .from("coffrets")
      .insert({
        chantier_id: chantierId,
        nom: nom.trim(),
        emplacement,
        alimentation,
        nombre_rangees: rangees,
        modules_par_rangee: modules,
      })
      .select()
      .single();

    setSaving(false);

    if (error) {
      setErreur(error.message);
      return;
    }

    setCoffrets((anciens) => [...anciens, data]);
    setCoffretId(data.id);
    setModal(false);
    setNom("");
    setEmplacement("");
    setMessage("Coffret créé avec succès.");
  }

  const [appareils, setAppareils] = useState<Appareil[]>([]);
  const [pret, setPret] = useState("");
  const [edition, setEdition] = useState<Appareil | null>(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [detailErreur, setDetailErreur] = useState("");
  const [contenu, setContenu] = useState<Composition>({});
  const [contenuModifie, setContenuModifie] = useState(false);
  const [ptsExist, setPtsExist] = useState<PointC[] | null>([]);

  useEffect(() => {
    let actif = true;
    if (!coffretId) return;
    async function charger() {
      const [d, c] = await Promise.all([
        supabase.from("differentiels").select("*").eq("coffret_id", coffretId),
        supabase.from("circuits").select("*").eq("coffret_id", coffretId),
      ]);
      if (!actif) return;
      if (d.error || c.error) {
        setErreur(d.error?.message || c.error?.message || "Erreur de lecture");
        return;
      }
      setAppareils([
        ...(d.data || []).map(x => ({ ...x, genre: "differentiels" as const })),
        ...(c.data || []).map(x => ({ ...x, genre: "circuits" as const })),
      ]);
      setPret(coffretId);
    }
    charger();
    return () => { actif = false; };
  }, [coffretId, revision]);

  const visibles = pret === coffretId ? appareils : [];
  const occupes = visibles.reduce((n, a) => n + a.largeur_modules, 0);
  async function modifierCoffret(){if(!coffret||busy||pret!==coffretId)return;const nom=prompt("Nom du coffret",coffret.nom);if(!nom?.trim())return;const r=prompt("Nombre de rangées",String(coffret.nombre_rangees));if(r===null)return;const m=prompt("Modules par rangée",String(coffret.modules_par_rangee));if(m===null)return;const nr=Number(r),nm=Number(m);if(!Number.isInteger(nr)||!Number.isInteger(nm)||nr<1||nr>24||nm<1||nm>72){setErreur("Dimensions invalides.");return;}if(visibles.some(a=>a.position<1||a.position+a.largeur_modules-1>nr*nm||Math.floor((a.position-1)/nm)!==Math.floor((a.position+a.largeur_modules-2)/nm))){setErreur("Déplacez les appareils concernés avant de réduire ou modifier le coffret.");return;}if(nm!==coffret.modules_par_rangee&&visibles.length&&!confirm("La numérotation des emplacements reste identique : les appareils peuvent changer de rangée. Continuer ?"))return;setBusy(true);try{const q=await supabase.from("coffrets").update({nom:nom.trim(),nombre_rangees:nr,modules_par_rangee:nm}).eq("id",coffretId).select().single();if(q.error)throw q.error;setCoffrets(old=>old.map(c=>c.id===coffretId?q.data:c));setMessage("Coffret modifié.");}catch(e){setErreur((e as Error).message);}finally{setBusy(false);}}
  async function supprimerCoffret(){if(!coffret||busy||pret!==coffretId)return;if(visibles.length){setErreur("Retirez les protections et circuits avant de supprimer ce coffret.");return;}if(!confirm("Supprimer ce coffret vide ?"))return;setBusy(true);try{const q=await supabase.from("coffrets").delete().eq("id",coffretId).select("id").single();if(q.error)throw q.error;setCoffrets(old=>old.filter(c=>c.id!==coffretId));setCoffretId("");setPret("");setMessage("Coffret supprimé.");}catch(e){setErreur((e as Error).message);}finally{setBusy(false);}}
  async function deplacerProtection(id:string, genre:string, position:number) {
    if (!coffret || busy || pret!==coffretId) return;
    const a=visibles.find(x=>x.id===id && x.genre===genre); if(!a || a.position===position)return;
    const m=coffret.modules_par_rangee;
    if(position<1 || position+a.largeur_modules-1>m*coffret.nombre_rangees || (position-1)%m+a.largeur_modules>m || visibles.some(b=>b!==a && position<b.position+b.largeur_modules && b.position<position+a.largeur_modules)){setErreur("Emplacement occupé ou trop étroit. Déplacez d’abord les appareils gênants vers un espace libre.");return;}
    setBusy(true);setErreur("");try{const q=await supabase.from(a.genre).update({position}).eq("id",a.id).eq("coffret_id",coffretId).select("id").single();if(q.error)throw q.error;setAppareils(old=>old.map(b=>b.id===a.id&&b.genre===a.genre?{...b,position}:b));setMessage("Appareil déplacé. Raccordements électriques inchangés.");}catch(e){setErreur((e as Error).message);}finally{setBusy(false);}
  }
  function ouvrir(position: number, a?: Appareil) {
    setDetailErreur(""); setContenu({}); setContenuModifie(false); setPtsExist([]);
    if (a?.genre === "circuits" && a.id) {
      setPtsExist(null);
      supabase.from("points_electriques").select("id,numero,type_point,alimente_par").eq("circuit_id", a.id).order("numero").then(r => {
        if (r.error) { setDetailErreur("Lecture du contenu impossible : " + r.error.message); return; }
        const rows = (r.data || []) as PointC[];
        setPtsExist(rows); setContenu(compter(rows.map(x => ({ type_point: x.type_point }))));
      });
    }
    setEdition(a || { id: "", coffret_id: coffretId, genre: "differentiels",
      nom: "", calibre: 40, poles: 2, position, largeur_modules: 2,
      sensibilite: 300, type: "A", repere: "", courbe: "C", differentiel_id: null,
      section: 2.5, type_circuit: "Prises", type_cable: "XVB" });
  }
  function modifier(changes: Partial<Appareil>) {
    setEdition(a => a ? { ...a, ...changes } : null);
  }
  async function sauverProtection(e: React.FormEvent) {
    e.preventDefault();
    if (!edition || !coffret || busy || pret !== coffretId) return;
    const a = edition;
    const largeur = a.largeur_modules;
    const m = coffret.modules_par_rangee;
    if (!Number.isInteger(largeur) || largeur < 1 || !Number.isInteger(a.position) || a.position < 1 ||
      a.position + largeur - 1 > coffret.nombre_rangees * m ||
      (a.position - 1) % m + largeur > m || visibles.some(b =>
        !(b.id === a.id && b.genre === a.genre) &&
        a.position < b.position + b.largeur_modules && b.position < a.position + largeur)) {
      setDetailErreur("Espace insuffisant ou emplacement déjà occupé."); return;
    }
    if (!a.nom.trim() || a.calibre <= 0) { setDetailErreur("Nom et calibre requis."); return; }
    if (a.genre === "differentiels" && a.parent_id) {
      const vus = new Set<string>([a.id]);
      let parent: string | null | undefined = a.parent_id;
      while (parent) {
        if (vus.has(parent)) { setDetailErreur("Boucle de raccordement interdite."); return; }
        vus.add(parent);
        const d = visibles.find(b => b.genre === "differentiels" && b.id === parent);
        if (!d) { setDetailErreur("Différentiel amont introuvable."); return; }
        parent = d.parent_id;
      }
    }
    if(a.genre==="circuits" && (!a.repere?.trim() || visibles.some(b=>b.genre==="circuits"&&b.id!==a.id&&b.repere?.trim().toUpperCase()===a.repere?.trim().toUpperCase()))){setDetailErreur("Repère de circuit absent ou déjà utilisé dans ce coffret.");return;}
    const commun = { coffret_id: coffretId, nom: a.nom.trim(), calibre: a.calibre,
      poles: a.poles, position: a.position, largeur_modules: largeur };
    const nouveauId = crypto.randomUUID();
    setBusy(true); setDetailErreur("");
    const { error } = await (async () => {
      if (a.genre === "differentiels") {
        const valeurs = { ...commun, sensibilite: a.sensibilite, type: a.type, parent_id: a.arrivee_generale ? null : a.parent_id || null, arrivee_generale: !!a.arrivee_generale };
        const q = supabase.from("differentiels");
        return a.id ? await q.update(valeurs).eq("id", a.id).eq("coffret_id", coffretId) : await q.insert(valeurs);
      }
      const valeurs = { ...commun, repere: a.repere?.trim().toUpperCase(), courbe: a.courbe, differentiel_id: a.differentiel_id || null,
        section: a.section, type_circuit: a.type_circuit, type_cable: a.type_cable };
      const q = supabase.from("circuits");
      return a.id ? await q.update(valeurs).eq("id", a.id).eq("coffret_id", coffretId) : await q.insert({ ...valeurs, id: nouveauId });
    })();
    if (error) { setBusy(false); setDetailErreur(error.message); return; }
    if (a.genre === "circuits" && contenuModifie && ptsExist) {
      try {
        const cid = a.id || nouveauId;
        const plan = planSynchro(ptsExist, contenu, () => crypto.randomUUID());
        if (plan.supprimer.length) { const r = await supabase.from("points_electriques").delete().in("id", plan.supprimer); if (r.error) throw r.error; }
        for (const m of plan.maj) { const r = await supabase.from("points_electriques").update({ numero: m.numero, alimente_par: m.alimente_par }).eq("id", m.id); if (r.error) throw r.error; }
        if (plan.inserer.length) { const r = await supabase.from("points_electriques").insert(plan.inserer.map(p => ({ id: p.id, circuit_id: cid, numero: p.numero, type_point: p.type_point, quantite: 1, nom: "", piece: "", emplacement: "", etage: "", notes: "", alimente_par: p.alimente_par }))); if (r.error) throw r.error; }
      } catch (err) { setBusy(false); setDetailErreur("Circuit enregistré, mais le contenu a échoué : " + (err as Error).message); setRevision(n => n + 1); return; }
    }
    setBusy(false);
    setEdition(null); setPret(""); setRevision(n => n + 1); setMessage("Protection enregistrée.");
  }
  async function supprimerProtection() {
    if (!edition?.id || busy || !window.confirm("Supprimer cette protection ?")) return;
    if (edition.genre === "differentiels" && visibles.some(a => a.differentiel_id === edition.id || a.parent_id === edition.id)) {
      setDetailErreur("Détachez d’abord les circuits et différentiels associés."); return;
    }
    setBusy(true);
    const { error } = await supabase.from(edition.genre).delete().eq("id", edition.id).eq("coffret_id", coffretId);
    setBusy(false);
    if (error) { setDetailErreur(error.message); return; }
    setEdition(null); setPret(""); setRevision(n => n + 1); setMessage("Protection supprimée.");
  }

  const inputStyle =
    "w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 outline-none focus:border-blue-500";

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">

      <header className="flex flex-wrap items-center justify-between gap-4 bg-[#111e31] px-6 py-5 text-white">
        <div>
          <h1 className="text-2xl font-bold">
            ⚡ Elec<span className="text-yellow-400">Plan</span>
          </h1>
          <p className="text-sm text-slate-400">
            Coffrets électriques
          </p>
        </div>

        <button
          onClick={() => router.push("/")}
          className="rounded-lg border border-slate-500 px-4 py-2 hover:bg-slate-700"
        >
          ← Tableau de bord
        </button>
      </header>

      <main className="mx-auto max-w-7xl p-6">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">
              Coffrets électriques
            </h2>
            <p className="mt-2 text-slate-500">
              Concevez et organisez vos tableaux électriques.
            </p>
          </div>

          <button
            disabled={!chantierId || chargement}
            onClick={() => {
              setErreur("");
              setModal(true);
            }}
            className="rounded-xl bg-yellow-400 px-5 py-3 font-bold hover:bg-yellow-500 disabled:opacity-50"
          >
            + Nouveau coffret
          </button>
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-green-700">
            {message}
          </div>
        )}

        {erreur && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {erreur}
          </div>
        )}

        <div className="mb-6 grid gap-5 rounded-xl bg-white p-5 shadow-sm md:grid-cols-2">

          <div>
            <label className="mb-2 block font-semibold">
              Chantier
            </label>

            <select
              className={inputStyle}
              value={chantierId}
              onChange={(e) => {
                setPret("");
                setChantierId(e.target.value);
                setCoffrets([]);
                setCoffretId("");
                setMessage("");
                setErreur("");
                setAlimentation(
                  chantiers.find(
                    (c) => c.id === e.target.value
                  )?.alimentation || "Monophasé 230 V"
                );
              }}
            >
              <option value="">Sélectionner un chantier</option>

              {chantiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block font-semibold">
              Coffret
            </label>

            <select
              className={inputStyle}
              value={coffretId}
              onChange={(e) => (setPret(""), setCoffretId(e.target.value))}
            >
              <option value="">Sélectionner un coffret</option>

              {coffrets.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
        </div>

        {chargement ? (
          <p>Chargement...</p>
        ) : coffret ? (
          <>

            <div className="mb-3 flex gap-2"><button disabled={busy||pret!==coffretId} onClick={modifierCoffret} className="rounded border p-2">Modifier le coffret</button><button disabled={busy||pret!==coffretId} onClick={supprimerCoffret} className="rounded border p-2 text-red-700">Supprimer le coffret</button></div><div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">

              {[
                ["Rangées", coffret.nombre_rangees],
                ["Modules par rangée", coffret.modules_par_rangee],
                [
                  "Capacité totale",
                  coffret.nombre_rangees *
                    coffret.modules_par_rangee,
                ],
                ["Alimentation", coffret.alimentation || "—"],
              ].map(([label, valeur]) => (
                <div
                  key={label}
                  className="rounded-xl bg-white p-5 shadow-sm"
                >
                  <p className="text-sm text-slate-500">
                    {label}
                  </p>
                  <p className="mt-2 text-xl font-bold">
                    {valeur}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-white p-6 shadow-sm">

              <h3 className="text-xl font-bold">
                {coffret.nom}
              </h3>

              <p className="mb-6 text-sm text-slate-500">
                {coffret.emplacement || "Coffret électrique"}
              </p>

              <p className="mb-2 text-xs text-slate-500 sm:hidden">↔ Faites défiler la rangée vers la droite · touchez un « + » pour ajouter un appareil</p>
              <div className="overflow-x-auto rounded-xl border-2 border-slate-400 bg-slate-300 p-2 sm:border-4 sm:p-5">

                <div
                  className="space-y-6"
                  style={{
                    minWidth:
                      coffret.modules_par_rangee * 30 + 16,
                  }}
                >
                  {Array.from({
                    length: coffret.nombre_rangees,
                  }).map((_, r) => (

                    <div key={r}>
                      <p className="mb-2 text-xs font-bold text-slate-600">
                        RANGÉE {r + 1}<span className="hidden sm:inline"> — glisser un appareil vers un emplacement libre</span>
                      </p>

                      <div
                        className="grid gap-px rounded bg-slate-700 p-1 sm:p-2"
                        style={{
                          gridTemplateColumns: `repeat(${coffret.modules_par_rangee}, minmax(28px, 1fr))`,
                        }}
                      >
                        {Array.from({
                          length: coffret.modules_par_rangee,
                        }).map((_, m) => {
                          const pos = r * coffret.modules_par_rangee + m + 1;
                          const appareil = visibles.find(a => pos >= a.position && pos < a.position + a.largeur_modules);
                          if (appareil && appareil.position !== pos) return null;
                          return appareil ? (
                            <button key={m} draggable={!busy} onDragStart={e=>{e.dataTransfer.setData("application/elecplan-protection",JSON.stringify({id:appareil.id,genre:appareil.genre}));e.dataTransfer.effectAllowed="move";}} onClick={() => ouvrir(pos, appareil)} style={{gridColumn: `span ${appareil.largeur_modules}`}} className="flex h-24 min-w-0 flex-col items-center justify-center overflow-hidden rounded border border-slate-400 bg-white text-xs text-slate-900">
                              <span className="max-w-full truncate font-bold">{appareil.genre === "differentiels" ? "DDR" : appareil.repere || "DJ"}</span>
                              <span>{appareil.calibre} A</span>
                              <span>{appareil.genre === "differentiels" ? `${appareil.sensibilite} mA` : appareil.courbe}</span>
                              <span className="mt-1 rounded bg-slate-800 px-2 text-white">I / O</span>
                            </button>
                          ) : <button key={m} disabled={pret !== coffretId || busy} onDragOver={e=>{if(e.dataTransfer.types.includes("application/elecplan-protection"))e.preventDefault();}} onDrop={e=>{e.preventDefault();try{const d=JSON.parse(e.dataTransfer.getData("application/elecplan-protection"));void deplacerProtection(d.id,d.genre,pos);}catch{}}} onClick={() => ouvrir(pos)} className="flex h-24 flex-col items-center justify-center border border-slate-500 bg-slate-600 text-slate-300 hover:bg-slate-500 disabled:opacity-50"><span className="text-xl">+</span><span className="mt-2 text-xs">{m+1}</span></button>;
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 space-y-2">
                <h3 className="font-bold">Raccordements électriques</h3>
                {visibles.map(a => { const lien = a.genre === "differentiels" ? a.parent_id : a.differentiel_id; const parent = visibles.find(d => d.genre === "differentiels" && d.id === lien); return <div key={`${a.genre}-${a.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-3 text-sm"><span>{a.repere ? `${a.repere} — ` : ""}{a.nom}</span><span>{a.genre === "differentiels" && a.arrivee_generale ? "Arrivée générale" : parent ? `Amont : ${parent.nom}` : "Amont non renseigné"}</span><button className="text-blue-700" onClick={()=>ouvrir(a.position,a)}>Modifier</button></div>; })}
              </div>
              
              <p className="mt-4 text-sm text-slate-500">
                {pret === coffretId ? `${occupes} modules occupés / ${coffret.nombre_rangees * coffret.modules_par_rangee} — ${coffret.nombre_rangees * coffret.modules_par_rangee - occupes} libres` : "Chargement des protections…"}
              </p>
            </div>
          </>
        ) : (
          <div className="rounded-xl bg-white p-16 text-center shadow-sm">
            <div className="mb-4 text-5xl">⚡</div>

            <h3 className="text-xl font-bold">
              Aucun coffret sélectionné
            </h3>

            <p className="mt-2 text-slate-500">
              Créez votre premier coffret électrique.
            </p>

            <button
              disabled={!chantierId}
              onClick={() => setModal(true)}
              className="mt-6 rounded-lg bg-[#111e31] px-5 py-3 text-white disabled:opacity-50"
            >
              Créer un coffret
            </button>
          </div>
        )}
      </main>

      {edition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={sauverProtection} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6">
            <h2 className="text-xl font-bold">{edition.id ? "Modifier" : "Ajouter"} une protection</h2>
            <label className="block">Appareil<select className={inputStyle} disabled={!!edition.id || busy} value={edition.genre} onChange={e => modifier(e.target.value === "circuits" ? {genre:"circuits", calibre:20, nom:"", repere:nextReference(visibles.filter(b=>b.genre==="circuits").map(b=>b.repere||"")), courbe:"C", section:2.5, type_circuit:"Prises", type_cable:"XVB"} : {genre:"differentiels", calibre:40, nom:"", sensibilite:300, type:"A"})}><option value="differentiels">Différentiel</option><option value="circuits">Disjoncteur</option></select></label>
            <label className="block">Nom<input required className={inputStyle} value={edition.nom} onChange={e=>modifier({nom:e.target.value})}/></label>
            <div className="grid grid-cols-2 gap-3">
              <label>Calibre (A)<input required type="number" min="1" max="125" className={inputStyle} value={edition.calibre} onChange={e=>modifier({calibre:Number(e.target.value)})}/></label>
              <label>Pôles<select className={inputStyle} value={edition.poles} onChange={e=>modifier({poles:Number(e.target.value)})}>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select></label>
              <label>Largeur (modules)<input required type="number" min="1" className={inputStyle} value={edition.largeur_modules} onChange={e=>modifier({largeur_modules:Number(e.target.value)})}/></label>
              <label>Position globale<input required type="number" min="1" className={inputStyle} value={edition.position} onChange={e=>modifier({position:Number(e.target.value)})}/></label>
            </div>
            {edition.genre === "differentiels" ? <div className="grid grid-cols-2 gap-3"><label>Sensibilité (mA)<select className={inputStyle} value={edition.sensibilite} onChange={e=>modifier({sensibilite:Number(e.target.value)})}>{[10,30,100,300].map(n=><option key={n}>{n}</option>)}</select></label><label>Type<select className={inputStyle} value={edition.type} onChange={e=>modifier({type:e.target.value})}>{["A","F","B"].map(n=><option key={n}>{n}</option>)}</select></label></div> : <>
              <div className="grid grid-cols-2 gap-3"><label>Repère<input required className={inputStyle} value={edition.repere || ""} onChange={e=>modifier({repere:e.target.value})}/></label><label>Courbe<select className={inputStyle} value={edition.courbe} onChange={e=>modifier({courbe:e.target.value})}>{["B","C","D"].map(n=><option key={n}>{n}</option>)}</select></label><label>Section (mm²)<input required type="number" min="0.5" step="0.5" className={inputStyle} value={edition.section ?? ""} onChange={e=>modifier({section:Number(e.target.value)})}/></label><label>Type de circuit<select className={inputStyle} value={edition.type_circuit} onChange={e=>modifier({type_circuit:e.target.value})}>{["Prises","Éclairage","Mixte","Spécialisé"].map(n=><option key={n}>{n}</option>)}</select></label></div>
              <label className="block">Type de câble<input className={inputStyle} value={edition.type_cable || ""} onChange={e=>modifier({type_cable:e.target.value})}/></label>
              <label className="block">Différentiel associé<select className={inputStyle} value={edition.differentiel_id || ""} onChange={e=>modifier({differentiel_id:e.target.value || null})}><option value="">Non renseigné</option>{visibles.filter(a=>a.genre==="differentiels").map(a=><option key={a.id} value={a.id}>{a.nom} — {a.sensibilite} mA</option>)}</select></label>
            </>}
            {edition.genre === "differentiels" && <label className="block">Différentiel amont<select className={inputStyle} value={edition.arrivee_generale ? "__general" : edition.parent_id || ""} onChange={e=>modifier(e.target.value === "__general" ? {parent_id:null,arrivee_generale:true} : {parent_id:e.target.value || null,arrivee_generale:false})}><option value="">Non renseigné</option><option value="__general">Arrivée générale (alimentation générale)</option>{visibles.filter(a=>a.genre==="differentiels" && a.id!==edition.id).map(a=><option key={a.id} value={a.id}>{a.nom} — {a.sensibilite} mA</option>)}</select></label>}
            {edition.genre === "circuits" && <div className="rounded-lg border p-3">
              <h3 className="font-bold">Contenu du circuit</h3>
              <p className="mb-2 text-xs text-slate-600">Indiquez ce qui est raccordé : le schéma unifilaire se crée tout seul, les points étant câblés dans l’ordre.</p>
              {ptsExist === null ? <p className="text-sm">Chargement…</p> : <>
                {CATALOGUE.map(g => <div key={g.groupe} className="mb-2"><div className="text-xs font-semibold uppercase text-slate-500">{g.groupe}</div>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">{g.types.map(t => <div key={t} className="flex items-center justify-between rounded bg-slate-50 px-2 py-1 text-sm"><span>{t}</span>
                    <span className="flex items-center gap-2"><button type="button" disabled={busy || !(contenu[t] > 0)} onClick={() => { setContenu(c => ({ ...c, [t]: Math.max(0, (c[t] || 0) - 1) })); setContenuModifie(true); }} className="h-7 w-7 rounded border bg-white disabled:opacity-30">−</button><b className="w-5 text-center">{contenu[t] || 0}</b><button type="button" disabled={busy || (contenu[t] || 0) >= 30} onClick={() => { setContenu(c => ({ ...c, [t]: (c[t] || 0) + 1 })); setContenuModifie(true); }} className="h-7 w-7 rounded border bg-white">+</button></span></div>)}</div></div>)}
                {Object.keys(contenu).filter(t => contenu[t] > 0 && !TYPES_CATALOGUE.includes(t)).length > 0 && <p className="text-xs text-slate-600">Autres points déjà présents (gérés dans « Schéma unifilaire ») : {Object.keys(contenu).filter(t => contenu[t] > 0 && !TYPES_CATALOGUE.includes(t)).map(t => `${contenu[t]} × ${t}`).join(", ")}</p>}
                <p className="text-sm">Total : {Object.values(contenu).reduce((x: number, y: number) => x + y, 0)} point(s) · {nombreSocles(contenu)} socle(s) de prise</p>
                {verifierContenu(edition.type_circuit || "", contenu).map(w => <p key={w} className="mt-1 text-sm text-amber-800">⚠ {w}</p>)}
              </>}
            </div>}
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">RGIE : conformité non validée. Vérifier le dimensionnement, le réseau, la protection différentielle et les caractéristiques du fabricant. {edition.genre === "circuits" && !edition.differentiel_id && "Différentiel non renseigné."}</div>
            {detailErreur && <p className="text-red-600">{detailErreur}</p>}
            <div className="flex flex-wrap justify-end gap-2">{edition.id && <button type="button" disabled={busy} onClick={supprimerProtection} className="rounded border border-red-300 px-3 py-2 text-red-700">Supprimer</button>}<button type="button" disabled={busy} onClick={()=>setEdition(null)} className="rounded border px-3 py-2">Annuler</button><button disabled={busy} className="rounded bg-yellow-400 px-4 py-2 font-bold">{busy ? "Enregistrement…" : "Enregistrer"}</button></div>
          </form>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

          <form
            onSubmit={creerCoffret}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-7 shadow-xl"
          >

            <h2 className="mb-6 text-2xl font-bold">
              Nouveau coffret électrique
            </h2>

            <div className="space-y-4">

              <label className="block">
                <span className="mb-2 block font-medium">
                  Nom du coffret
                </span>
                <input
                  required
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  placeholder="Coffret principal"
                  className={inputStyle}
                />
              </label>

              <label className="block">
                <span className="mb-2 block font-medium">
                  Emplacement
                </span>
                <input
                  value={emplacement}
                  onChange={(e) => setEmplacement(e.target.value)}
                  placeholder="Garage, cave, buanderie..."
                  className={inputStyle}
                />
              </label>

              <label className="block">
                <span className="mb-2 block font-medium">
                  Alimentation
                </span>

                <select
                  value={alimentation}
                  onChange={(e) => setAlimentation(e.target.value)}
                  className={inputStyle}
                >
                  {Array.from(
                    new Set([
                      alimentation,
                      "Monophasé 230 V",
                      "Triphasé 3 × 230 V",
                      "Triphasé 3 × 400 V + N",
                    ])
                  ).map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-4">

                <label>
                  <span className="mb-2 block font-medium">
                    Nombre de rangées
                  </span>

                  <select
                    value={rangees}
                    onChange={(e) => setRangees(Number(e.target.value))}
                    className={inputStyle}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span className="mb-2 block font-medium">
                    Modules par rangée
                  </span>

                  <select
                    value={modules}
                    onChange={(e) => setModules(Number(e.target.value))}
                    className={inputStyle}
                  >
                    {[12, 13, 18, 24, 36].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>

              </div>

              <div className="rounded-lg bg-slate-100 p-4">
                Capacité totale :{" "}
                <strong>{rangees * modules} modules</strong>
              </div>

              {erreur && (
                <p className="text-sm text-red-600">{erreur}</p>
              )}

            </div>

            <div className="mt-7 flex justify-end gap-3">

              <button
                type="button"
                disabled={saving}
                onClick={() => setModal(false)}
                className="rounded-lg border border-slate-300 px-5 py-3"
              >
                Annuler
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-yellow-400 px-5 py-3 font-bold hover:bg-yellow-500 disabled:opacity-50"
              >
                {saving ? "Création..." : "Créer le coffret"}
              </button>

            </div>
          </form>
        </div>
      )}
    </div>
  );
}