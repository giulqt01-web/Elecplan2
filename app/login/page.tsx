
"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [vu, setVu] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setVu(true); return; }
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVu(true); o.disconnect(); } }, { threshold: 0.15 });
    o.observe(el); return () => o.disconnect();
  }, []);
  return <div ref={ref} style={{ transitionDelay: delay + "ms" }} className={"transition-all duration-700 ease-out motion-reduce:transition-none " + (vu ? "translate-y-0 opacity-100" : "translate-y-10 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100") + " " + className}>{children}</div>;
}

const TUILES = [
  { t: "Dictez. Le schéma suit.", d: "Décrivez l'installation avec vos mots, ou à la voix. Pièces, circuits, protections : tout est analysé pour vous.", ic: "🎤", sombre: true },
  { t: "Un plan de position, point par point.", d: "Placez chaque prise et chaque lampe dans l'ordre, sans rien oublier.", ic: "📍", sombre: false },
  { t: "Le devis en trois touches.", d: "Vos prix enregistrés, un tap par ligne. Envoyé au client directement.", ic: "🧾", sombre: false },
  { t: "Planning et factures.", d: "Votre journée comme vous l'écrivez. Vos factures émises proprement.", ic: "📅", sombre: true },
];

export default function LoginPage() {
  const [prog, setProg] = useState(0);
  useEffect(() => {
    let raf = 0;
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setProg(Math.min(1, window.scrollY / Math.max(1, window.innerHeight * 0.6)))); };
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => { window.removeEventListener("scroll", f); cancelAnimationFrame(raf); };
  }, []);
  const aller = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inscription, setInscription] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState(false);

  async function authentification(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setErreur(false);

    try {
      if (inscription) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        if (data.session) {
          router.replace("/");
        } else {
          setMessage(
            "Vérifiez votre boîte mail pour confirmer votre inscription."
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        router.replace("/");
      }
    } catch (error) {
      setErreur(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="bg-[#fbfbfd] text-[#1d1d1f]">
      <nav className="fixed inset-x-0 top-0 z-50 border-b border-black/5 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between px-5 text-sm">
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="font-semibold">⚡ Elec<span className="text-yellow-500">Plan</span></button>
          <div className="hidden gap-7 text-xs text-[#515154] sm:flex">
            <button type="button" onClick={() => aller("points")} className="hover:text-black">Points forts</button>
            <button type="button" onClick={() => aller("demo")} className="hover:text-black">Démonstration</button>
          </div>
          <button type="button" onClick={() => aller("connexion")} className="rounded-full bg-[#1d1d1f] px-4 py-1 text-xs font-medium text-white hover:bg-black">Connexion</button>
        </div>
      </nav>

      <section className="px-5 pb-10 pt-28 text-center md:pt-36">
        <p className="text-sm font-semibold text-yellow-600 md:text-base">ElecPlan PRO</p>
        <h1 className="mx-auto mt-3 max-w-4xl text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">Moins de clics.<br />Plus de temps.</h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-[#515154] md:text-2xl">Le schéma unifilaire, le plan, le devis et la facture. Depuis votre téléphone, sur le chantier.</p>
        <div className="mt-8 flex items-center justify-center gap-6 text-base md:text-lg">
          <button type="button" onClick={() => aller("connexion")} className="rounded-full bg-yellow-400 px-6 py-2.5 font-medium text-black hover:bg-yellow-300">Se connecter</button>
          <button type="button" onClick={() => aller("demo")} className="text-blue-700 hover:underline">Voir la démo ›</button>
        </div>
        <div id="demo" className="mx-auto mt-14 max-w-4xl scroll-mt-16" style={{ transform: `scale(${0.9 + 0.1 * prog})`, transformOrigin: "top center" }}>
          <div className="overflow-hidden rounded-[28px] bg-black p-2 shadow-2xl ring-1 ring-black/10 md:rounded-[40px] md:p-3">
            <video src="/demo.mp4" autoPlay muted loop playsInline preload="metadata" className="aspect-video w-full rounded-[20px] bg-[#0f172a] md:rounded-[30px]" />
          </div>
          <p className="mt-3 text-xs text-[#86868b]">Illustration animée</p>
        </div>
      </section>

      <section id="points" className="mx-auto max-w-5xl scroll-mt-16 px-5 py-16 md:py-24">
        <Reveal><h2 className="mx-auto max-w-3xl text-center text-4xl font-semibold tracking-tight md:text-6xl">Tout votre chantier. Un seul endroit.</h2></Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {TUILES.map((x, k) => (
            <Reveal key={x.t} delay={k * 80}>
              <div className={"flex h-full min-h-[300px] flex-col justify-between rounded-[28px] p-8 md:p-10 " + (x.sombre ? "bg-[#101e32] text-white" : "bg-[#f5f5f7]")}>
                <div>
                  <h3 className="text-2xl font-semibold leading-tight md:text-4xl">{x.t}</h3>
                  <p className={"mt-4 text-base md:text-lg " + (x.sombre ? "text-slate-300" : "text-[#515154]")}>{x.d}</p>
                </div>
                <div className="mt-8 text-6xl" aria-hidden="true">{x.ic}</div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="relative isolate overflow-hidden bg-[#101e32] px-5 py-28 text-center text-white md:py-40">
        <video src="/fond-login.mp4" poster="/fond-login.jpg" autoPlay muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-60 motion-reduce:hidden" />
        <Reveal><h2 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight md:text-6xl">Pensé par un électricien.<br /><span className="text-yellow-400">Pour les électriciens.</span></h2></Reveal>
        <Reveal delay={100}><p className="mx-auto mt-6 max-w-xl text-lg text-slate-300">Règles RGIE sourcées, schémas à valider avant tout contrôle. Vous gardez la main.</p></Reveal>
      </section>

      <section id="connexion" className="flex min-h-[100svh] scroll-mt-0 flex-col items-center justify-center bg-[#f5f5f7] px-5 py-20">
        <Reveal className="flex w-full flex-col items-center">
          <h2 className="mb-8 text-center text-4xl font-semibold tracking-tight md:text-5xl">Prêt à gagner du temps ?</h2>
      <form
        onSubmit={authentification}
        className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl ring-1 ring-black/5"
      >
        <h2 className="text-center text-2xl font-bold">
          {inscription
            ? "Créer votre compte"
            : "Bienvenue sur ElecPlan"}
        </h2>

        <p className="mb-8 mt-2 text-center text-sm text-slate-500">
          {inscription
            ? "Rejoignez votre espace professionnel."
            : "Connectez-vous à votre espace professionnel."}
        </p>

        <label className="mb-5 block">
          <span className="mb-2 block text-sm font-medium">
            Adresse e-mail
          </span>

          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="exemple@email.be"
            className="w-full rounded-lg border border-slate-300 p-3 outline-none focus:border-blue-500"
          />
        </label>

        <label className="mb-6 block">
          <span className="mb-2 block text-sm font-medium">
            Mot de passe
          </span>

          <input
            type="password"
            required
            minLength={8}
            autoComplete={
              inscription ? "new-password" : "current-password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 caractères"
            className="w-full rounded-lg border border-slate-300 p-3 outline-none focus:border-blue-500"
          />
        </label>

        {message && (
          <div
            role="status"
            className={`mb-5 rounded-lg p-3 text-sm ${
              erreur
                ? "bg-red-50 text-red-700"
                : "bg-green-50 text-green-700"
            }`}
          >
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-yellow-400 p-3 font-bold transition hover:bg-yellow-500 disabled:opacity-50"
        >
          {loading
            ? "Veuillez patienter..."
            : inscription
            ? "Créer mon compte"
            : "Se connecter"}
        </button>

        <div className="mt-6 border-t border-slate-200 pt-6 text-center text-sm">
          <span className="text-slate-500">
            {inscription
              ? "Déjà un compte ? "
              : "Pas encore de compte ? "}
          </span>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setInscription(!inscription);
              setMessage("");
            }}
            className="font-semibold text-blue-700 hover:underline"
          >
            {inscription ? "Se connecter" : "S'inscrire"}
          </button>
        </div>
      </form>

      <p className="mt-8 text-center text-xs text-[#86868b]">
        ElecPlan — Conçu pour les électriciens belges
      </p>

        </Reveal>
      </section>
    </main>
  );
}

