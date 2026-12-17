"use client";
import { chantierHref } from "@/lib/chantier-context";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AvancementChantier from "./shared/AvancementChantier";

const ICONES_OUTILS: Record<string, string> = {
  "Schéma unifilaire": "M13 2 4 14h7l-1 8 9-12h-7z",
  "Planning": "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  "Plan de position": "M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6",
  "Coffrets électriques": "M4 3h16v18H4zM4 9h16M4 15h16M9 3v18",
  "Calculs électriques": "M5 3h14v18H5zM8 7h8M8 12h2M12 12h2M8 16h2M12 16h2M16 12v4",
  "Contrôle RGIE": "M12 3 4 6v6c0 5 3.5 8 8 9 4.500-1 8-4 8-9V6zM9 12l2 2 4-4",
  "Devis": "M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6",
  "Photos": "M4 7h3l2-3h6l2 3h3v13H4zM12 17a4 4 0 100-8 4 4 0 000 8z",
  "Points": "M12 5a3 3 0 100 6 3 3 0 000-6zM12 11v9M7 20h10",
};
const tools = [
  { icon: "⚡", name: "Schéma unifilaire", description: "Créez vos schémas électriques." },
  { icon: "⌂", name: "Plan de position", description: "Dessinez vos installations." },
  { icon: "▤", name: "Coffrets électriques", description: "Organisez vos protections." },
  { icon: "▧", name: "Calculs électriques", description: "Dimensionnez vos circuits." },
  { icon: "✓", name: "Contrôle RGIE", description: "Vérifiez vos installations." },
  { icon: "€", name: "Devis", description: "Préparez vos offres de prix." },
];

type Client = { id: string; nom: string; prenom: string | null; entreprise: string | null; adresse: string | null; code_postal: string | null; ville: string | null; pays: string | null; email: string | null; telephone: string | null; numero_tva: string | null };
const nomClient = (c: Client) => c.entreprise?.trim() || [c.nom, c.prenom].filter(Boolean).join(" ");
const adresseClient = (c: Client) => [c.adresse, [c.code_postal, c.ville].filter(Boolean).join(" "), c.pays].filter(Boolean).join(", ");

type Chantier = {
  client_id: string | null;
  id: string;
  nom: string;
  client: string;
  adresse: string | null;
  statut: string;
  type_installation: string | null;
  alimentation: string | null;
  notes: string | null;
};

const formulaireVide = {
  nom: "",
  client: "",
  client_id: "",
  adresse: "",
  statut: "En cours",
  type_installation: "Maison",
  alimentation: "À déterminer",
  notes: "",
};

const inputStyle =
  "w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 outline-none focus:border-blue-500";

export default function Home() {
  const router = useRouter();

  const [active, setActive] = useState("Tableau de bord");
  useEffect(() => {
    const sync = () => { const v = new URLSearchParams(window.location.search).get("vue"); setActive(v === "chantiers" ? "Mes chantiers" : v === "clients" ? "Mes clients" : "Tableau de bord"); setSelected(null); };
    sync(); window.addEventListener("popstate", sync); return () => window.removeEventListener("popstate", sync);
  }, []);
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [chantiers, setChantiers] = useState<Chantier[]>([]);
  const [clientsEnregistres, setClientsEnregistres] = useState<Client[]>([]);
  const [erreurClients, setErreurClients] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Chantier | null>(null);
  const [form, setForm] = useState(formulaireVide);
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function initialiser() {
      const { data, error } = await supabase.auth.getUser();

      if (cancelled) return;

      if (error || !data.user) {
        router.replace("/login");
        return;
      }

      setEmail(data.user.email || "");
      setUserId(data.user.id);

      const result = await supabase
        .from("chantiers")
        .select("*")
        .eq("user_id", data.user.id)
        .order("created_at", { ascending: false });

      const contacts = await supabase.from("clients").select("id,nom,prenom,entreprise,adresse,code_postal,ville,pays,email,telephone,numero_tva").eq("user_id", data.user.id).order("nom");
      if (cancelled) return;
      if (contacts.error) setErreurClients(contacts.error.message);
      else setClientsEnregistres(contacts.data || []);

      if (result.error) {
        setErreur(result.error.message);
      } else {
        setChantiers(result.data || []);
      }

      setLoading(false);
    }

    initialiser();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === "SIGNED_OUT") {
          setChantiers([]);
          setClientsEnregistres([]);
          setUserId("");
          setLoading(true);
          router.replace("/login");
        }
      }
    );

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  async function chargerChantiers() {
    const { data, error } = await supabase
      .from("chantiers")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      setErreur(error.message);
      return false;
    }

    setChantiers(data || []);
    return true;
  }

  function naviguer(page: string) {
    const routes: Record<string,string> = { "Schéma unifilaire": "/unifilaire", "Plan de position": "/plan", "Coffrets électriques": "/coffrets", "Devis": "/devis", "Calculs électriques": "/calculs" };
    if (routes[page]) { router.push(routes[page]); return; }
    setSelected(null);
    setActive(page);
    setMessage("");
    setErreur("");
  }

  function nouveauChantier() {
    setEditingId(null);
    setForm({ ...formulaireVide });
    setErreur("");
    setMessage("");
    setModal(true);
  }

  function modifierChantier(chantier: Chantier) {
    setEditingId(chantier.id);
    setForm({
      nom: chantier.nom,
      client: chantier.client,
      client_id: chantier.client_id || "",
      adresse: chantier.adresse || "",
      statut: chantier.statut,
      type_installation: chantier.type_installation || "Maison",
      alimentation: chantier.alimentation || "À déterminer",
      notes: chantier.notes || "",
    });
    setErreur("");
    setMessage("");
    setModal(true);
  }

  async function enregistrerChantier(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (saving || !userId) return;

    if (!form.nom.trim() || !form.client.trim()) {
      setErreur("Le nom du chantier et du client sont obligatoires.");
      return;
    }

    setSaving(true);
    setErreur("");
    setMessage("");

    const valeurs = {
      ...form,
      client_id: form.client_id || null,
      nom: form.nom.trim(),
      client: form.client.trim(),
      adresse: form.adresse.trim(),
      notes: form.notes.trim(),
    };

    try {
      const result = editingId
        ? await supabase
            .from("chantiers")
            .update(valeurs)
            .eq("id", editingId)
            .eq("user_id", userId)
            .select()
            .single()
        : await supabase
            .from("chantiers")
            .insert({ ...valeurs, user_id: userId })
            .select()
            .single();

      if (result.error) throw result.error;

      setModal(false);
      setSelected(null);
      setActive("Mes chantiers");
      setMessage(
        editingId
          ? "Chantier modifié avec succès."
          : "Chantier créé avec succès."
      );

      await chargerChantiers();
    } catch (error) {
      setErreur(
        (error as { message?: string }).message ||
          "Impossible d'enregistrer le chantier."
      );
    } finally {
      setSaving(false);
    }
  }

  async function supprimerChantier(chantier: Chantier) {
    if (saving) return;

    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer le chantier "${chantier.nom}" ?`
    );

    if (!confirmation) return;

    setSaving(true);
    setErreur("");
    setMessage("");

    try {
      const { error } = await supabase
        .from("chantiers")
        .delete()
        .eq("id", chantier.id)
        .eq("user_id", userId)
        .select("id")
        .single();

      if (error) throw error;

      setSelected(null);
      setMessage("Chantier supprimé.");
      await chargerChantiers();
    } catch (error) {
      setErreur(
        (error as { message?: string }).message ||
          "Impossible de supprimer le chantier."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deconnexion() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setErreur(error.message);
      return;
    }

    router.replace("/login");
  }

  const clients = Array.from(
    new Set(chantiers.map((chantier) => chantier.client))
  );

  const stats = [
    { label: "Chantiers", value: chantiers.length, icon: "📁" },
    {
      label: "En cours",
      value: chantiers.filter((c) => c.statut === "En cours").length,
      icon: "◷",
    },
    { label: "Clients", value: clientsEnregistres.length, icon: "👥" },
    {
      label: "Dossiers terminés",
      value: chantiers.filter((c) => c.statut === "Terminé").length,
      icon: "✓",
    },
  ];

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#101e32] text-white">
        <h1 className="text-4xl font-bold">
          ⚡ Elec<span className="text-yellow-400">Plan</span>
        </h1>
        <p className="mt-5 text-slate-300">
          Chargement de votre espace...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 ">

      {/* CONTENU PRINCIPAL */}

      <main className="min-w-0 flex-1">

        <header className="ep-pagehead flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <p className="text-sm text-slate-500">
            ElecPlan / {active}
          </p>

          <div className="flex items-center gap-3">
            <span className="break-all text-sm font-medium">
              {email}
            </span>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#101e32] font-bold text-yellow-400">
              {email.slice(0, 2).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-7xl p-5 md:p-8">

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold md:text-3xl">
                {selected ? selected.nom : active}
              </h2>
              <p className="mt-1 hidden text-slate-500 md:block">
                Gérez vos installations électriques simplement.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={nouveauChantier}
                className="rounded-lg bg-yellow-400 px-4 py-2.5 text-sm font-semibold shadow-sm hover:bg-yellow-500"
              >
                + Chantier
              </button>
              <button
                onClick={() => router.push("/devis?nouveau=1")}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:border-slate-400"
              >
                + Devis
              </button>
              <button
                onClick={() => router.push("/clients")}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:border-slate-400"
              >
                + Client
              </button>
            </div>
          </div>

          {erreurClients && !modal && <p role="alert" className="mb-4 text-red-700">Chargement des clients : {erreurClients}</p>}
          {message && (
            <div role="status" className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-green-800">
              {message}
            </div>
          )}

          {erreur && !modal && (
            <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
              {erreur}
            </div>
          )}

          {/* TABLEAU DE BORD */}

          {active === "Tableau de bord" && !selected && (
            <>
              <div className="mb-6 grid grid-cols-4 gap-2 md:gap-4">
                {stats.map((stat) => (
                  <button
                    type="button"
                    key={stat.label}
                    onClick={() => { if (stat.label === "Clients") router.push("/clients"); else { window.history.pushState(null, "", "/?vue=chantiers"); setActive("Mes chantiers"); setSelected(null); } }}
                    className="rounded-xl border border-slate-200 bg-white px-2 py-3 text-center shadow-sm transition hover:border-blue-400 md:p-4"
                  >
                    <p className="text-2xl font-bold leading-none md:text-3xl">
                      {stat.value}
                    </p>
                    <p className="mt-1.5 text-[11px] leading-tight text-slate-500 md:text-sm">
                      {stat.label === "Dossiers terminés" ? "Terminés" : stat.label}
                    </p>
                  </button>
                ))}
              </div>

              <h3 className="mb-3 text-lg font-bold">
                Outils électriques
              </h3>

              <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                {tools.map((tool) => (
                  <button
                    key={tool.name}
                    onClick={() => naviguer(tool.name)}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-blue-400 hover:shadow-md"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#101e32] text-yellow-400">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONES_OUTILS[tool.name] || ICONES_OUTILS["Schéma unifilaire"]} /></svg>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight">{tool.name}</span>
                      <span className="mt-0.5 hidden text-xs text-slate-500 md:block">{tool.description}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* LISTE DES CHANTIERS */}

          {!selected &&
            (active === "Tableau de bord" ||
              active === "Mes chantiers") && (
              <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

                <div className="border-b border-slate-200 p-5">
                  <h3 className="text-lg font-bold">
                    {active === "Tableau de bord"
                      ? "Chantiers récents"
                      : "Tous mes chantiers"}
                  </h3>
                </div>

                {chantiers.length === 0 ? (
                  <div className="p-12 text-center">
                    <div className="mb-4 text-5xl">📁</div>
                    <h4 className="font-semibold">
                      Aucun chantier pour le moment
                    </h4>
                    <p className="mt-2 text-sm text-slate-500">
                      Créez votre premier chantier pour commencer.
                    </p>
                    <button
                      onClick={nouveauChantier}
                      className="mt-5 rounded-lg bg-[#101e32] px-5 py-3 text-sm text-white"
                    >
                      Créer un chantier
                    </button>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {(active === "Tableau de bord" ? chantiers.slice(0, 5) : chantiers).map((chantier) => (
                      <li key={chantier.id} className="p-4 hover:bg-slate-50">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <button
                              onClick={() => { setActive("Mes chantiers"); setSelected(chantier); }}
                              className="text-left text-base font-semibold text-blue-800 hover:underline"
                            >
                              {chantier.nom}
                            </button>
                            <p className="mt-0.5 text-sm text-slate-600">{chantier.client}{chantier.alimentation ? ` · ${chantier.alimentation}` : ""}</p>
                            {chantier.adresse && <p className="text-xs text-slate-500">{chantier.adresse}</p>}
                          </div>
                          <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                            chantier.statut === "Terminé"
                              ? "bg-green-100 text-green-700"
                              : chantier.statut === "En préparation"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-blue-100 text-blue-700"
                          }`}>
                            {chantier.statut}
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {([["Coffret", "/coffrets"], ["Schéma", "/unifilaire"], ["Devis", "/devis"], ["PDF", "/dossier-rgie"]] as const).map(([l, chemin]) => (
                            <button
                              key={l}
                              onClick={() => router.push(chantierHref(chemin, chantier.id))}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:border-blue-400 hover:text-blue-800"
                            >
                              {l}
                            </button>
                          ))}
                          <span className="ml-auto flex gap-3 text-sm">
                            <button disabled={saving} onClick={() => modifierChantier(chantier)} className="font-medium text-blue-700 hover:underline disabled:opacity-50">Modifier</button>
                            <button disabled={saving} onClick={() => supprimerChantier(chantier)} className="font-medium text-red-600 hover:underline disabled:opacity-50">Supprimer</button>
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
          )}

          {/* FICHE CHANTIER */}

          {selected && (
            <>
              <button
                onClick={() => setSelected(null)}
                className="mb-5 font-medium text-blue-700 hover:underline"
              >
                ← Retour aux chantiers
              </button>

              <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl font-bold">
                    Informations du chantier
                  </h3>
                  <button
                    onClick={() => modifierChantier(selected)}
                    className="rounded-lg bg-yellow-400 px-4 py-2 font-medium"
                  >
                    Modifier
                  </button>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  {[
                    ["Client", selected.client],
                    ["Adresse", selected.adresse],
                    ["Type d'installation", selected.type_installation],
                    ["Alimentation", selected.alimentation],
                    ["Statut", selected.statut],
                    ["Remarques", selected.notes],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-sm text-slate-500">
                        {label}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap font-medium">
                        {value || "Non renseigné"}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <AvancementChantier chantierId={selected.id} />

              <h3 className="mb-3 text-lg font-bold">
                Accès rapides
              </h3>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {([
                  ["Devis", "/devis", "Devis"],
                  ["Coffrets", "/coffrets", "Coffrets électriques"],
                  ["Générateur", "/generateur", "Schéma unifilaire"],
                  ["Schéma unifilaire", "/unifilaire", "Schéma unifilaire"],
                  ["Plan de position", "/plan", "Plan de position"],
                  ["Dossier PDF et contrôles", "/dossier-rgie", "Contrôle RGIE"],
                  ["Planifier une intervention", "/planning", "Planning"],
                  ["Photos", "/photos", "Photos"],
                  ["Points", "/points", "Points"],
                ] as const).map(([libelle, chemin, icone]) => (
                  <button
                    key={libelle}
                    onClick={() => router.push(chantierHref(chemin, selected.id))}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-blue-400 hover:shadow-md"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#101e32] text-yellow-400">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONES_OUTILS[icone] || ICONES_OUTILS["Schéma unifilaire"]} /></svg>
                    </span>
                    <span className="text-sm font-semibold leading-tight">{libelle}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* CLIENTS */}

          {active === "Mes clients" && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-5 text-xl font-bold">
                Mes clients
              </h3>

              {clients.length === 0 && (
                <p className="text-slate-500">
                  Aucun client enregistré.
                </p>
              )}

              {clients.map((client) => (
                <div
                  key={client}
                  className="flex items-center justify-between border-b border-slate-100 py-4"
                >
                  <div>
                    <p className="font-semibold">{client}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {chantiers.filter((c) => c.client === client).length} chantier(s)
                    </p>
                  </div>
                  <span className="text-2xl">👤</span>
                </div>
              ))}
            </section>
          )}

          {/* AUTRES MODULES */}

          {!selected &&
            !["Tableau de bord", "Mes chantiers", "Mes clients"].includes(active) && (
              <section className="rounded-xl border border-slate-200 bg-white p-16 text-center shadow-sm">
                <div className="mb-5 text-5xl">⚡</div>
                <h3 className="text-xl font-bold">{active}</h3>
                <p className="mt-3 text-slate-500">
                  Ce module est en cours de développement.
                </p>
              </section>
          )}
        </div>
      </main>

      {/* FORMULAIRE */}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={enregistrerChantier}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl md:p-8"
          >
            <h2 className="text-2xl font-bold">
              {editingId ? "Modifier le chantier" : "Nouveau chantier"}
            </h2>

            <p className="mb-6 mt-2 text-sm text-slate-500">
              Informations générales de l'installation électrique.
            </p>

            {erreur && (
              <div role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {erreur}
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">

              <label className="block">
                <span className="mb-2 block text-sm font-medium">
                  Nom du chantier *
                </span>
                <input
                  required
                  value={form.nom}
                  onChange={(e) => setForm({ ...form, nom: e.target.value })}
                  placeholder="Rénovation maison"
                  className={inputStyle}
                />
              </label>

              <div className="space-y-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium">Client enregistré</span>
                  <select className={inputStyle} value={form.client_id} onChange={(e) => {
                    const id = e.target.value;
                    const c = clientsEnregistres.find((x) => x.id === id);
                    setForm((f) => ({ ...f, client_id: id, client: c ? nomClient(c) : f.client, adresse: c && !f.adresse.trim() ? adresseClient(c) : f.adresse }));
                  }}>
                    <option value="">Saisie manuelle / ancien client</option>
                    {form.client_id && !clientsEnregistres.some((c) => c.id === form.client_id) && <option value={form.client_id}>Client lié (fiche indisponible)</option>}
                    {clientsEnregistres.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}{c.ville ? ` — ${c.ville}` : ""}</option>)}
                  </select>
                </label>
                {erreurClients && <p className="text-sm text-red-700">Clients : {erreurClients}</p>}
                {!form.client_id && <label className="block"><span className="text-sm">Nom du client *</span><input required className={inputStyle} value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} /></label>}
                {clientsEnregistres.filter((c) => c.id === form.client_id).map((c) => <div key={c.id} className="rounded-lg bg-slate-50 p-3 text-xs space-y-1">
                  <p>{c.email || ""} {c.telephone || ""}</p><p>{c.numero_tva || ""}</p><p>{adresseClient(c)}</p>
                  <button type="button" className="font-medium text-blue-700 underline" onClick={() => setForm((f) => ({ ...f, adresse: adresseClient(c) }))}>Utiliser l’adresse du client</button>
                </div>)}
                <button type="button" className="text-xs text-blue-700 underline" onClick={() => router.push("/clients")}>Gérer les clients (quitter le formulaire)</button>
              </div>

              <label className="block sm:col-span-2">
                <span className="mb-2 block text-sm font-medium">
                  Adresse du chantier
                </span>
                <input
                  value={form.adresse}
                  onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                  placeholder="Rue, numéro, code postal, commune"
                  className={inputStyle}
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium">
                  Type d'installation
                </span>
                <select
                  value={form.type_installation}
                  onChange={(e) => setForm({ ...form, type_installation: e.target.value })}
                  className={inputStyle}
                >
                  {["Maison", "Appartement", "Commerce", "Industrie", "Autre"].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium">
                  Alimentation électrique
                </span>
                <select
                  value={form.alimentation}
                  onChange={(e) => setForm({ ...form, alimentation: e.target.value })}
                  className={inputStyle}
                >
                  {[
                    "À déterminer",
                    "Monophasé 230 V",
                    "Triphasé 3 × 230 V",
                    "Triphasé 3 × 400 V + N",
                  ].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-2 block text-sm font-medium">
                  Statut du chantier
                </span>
                <select
                  value={form.statut}
                  onChange={(e) => setForm({ ...form, statut: e.target.value })}
                  className={inputStyle}
                >
                  {["En préparation", "En cours", "Terminé"].map((statut) => (
                    <option key={statut}>{statut}</option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-2 block text-sm font-medium">
                  Remarques
                </span>
                <textarea
                  rows={4}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Informations complémentaires..."
                  className={inputStyle}
                />
              </label>
            </div>

            <div className="mt-8 flex justify-end gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setModal(false);
                  setErreur("");
                }}
                className="rounded-lg border border-slate-300 px-5 py-3 disabled:opacity-50"
              >
                Annuler
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-yellow-400 px-5 py-3 font-semibold hover:bg-yellow-500 disabled:opacity-50"
              >
                {saving
                  ? "Enregistrement..."
                  : editingId
                  ? "Enregistrer"
                  : "Créer le chantier"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}