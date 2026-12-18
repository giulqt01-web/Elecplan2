
"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

// Vidéo de démonstration : renseigner NEXT_PUBLIC_DEMO_VIDEO_URL (lien YouTube, Vimeo ou fichier .mp4/.webm). Par défaut : /demo.mp4 (animation illustrée dans public/).
const DEMO = (process.env.NEXT_PUBLIC_DEMO_VIDEO_URL || "/demo.mp4").trim();
function lienIntegre(url: string): { type: "iframe" | "video"; src: string } | null {
  if (!/^https:\/\//i.test(url) && !/^\/[\w./-]+$/.test(url)) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0` };
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return { type: "iframe", src: `https://player.vimeo.com/video/${vm[1]}?autoplay=1` };
  if (/\.(mp4|webm|mov)(\?.*)?$/i.test(url)) return { type: "video", src: url };
  return null;
}

export default function LoginPage() {
  const [demoOuverte, setDemoOuverte] = useState(false);
  const demo = DEMO ? lienIntegre(DEMO) : null;
  const [anim, setAnim] = useState(false);
  const [vu, setVu] = useState(false);
  const zone = useRef<HTMLElement | null>(null);
  useEffect(() => {
    try { setAnim(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch { setAnim(true); }
    const el = zone.current;
    if (!el || typeof IntersectionObserver === "undefined") { setVu(true); return; }
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVu(true); }, { threshold: 0.25 });
    o.observe(el); return () => o.disconnect();
  }, []);
  const descendre = () => document.getElementById("connexion")?.scrollIntoView({ behavior: "smooth", block: "start" });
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
    <main className="bg-[#101e32] text-slate-900">
      <section className="relative isolate flex h-[100svh] min-h-[520px] flex-col items-center justify-center overflow-hidden px-5 text-center">
        {anim ? (
          <video src="/fond-login.mp4" poster="/fond-login.jpg" autoPlay muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1} className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/fond-login.jpg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover" />
        )}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10" style={{ background: "radial-gradient(ellipse at center, rgba(16,30,50,.82) 0%, rgba(16,30,50,.35) 70%, rgba(16,30,50,.65) 100%)" }} />
        <header className="absolute inset-x-0 top-0 flex items-center justify-between p-5">
          <span className="text-xl font-bold text-white">⚡ Elec<span className="text-yellow-400">Plan</span></span>
          <button type="button" onClick={descendre} className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Connexion</button>
        </header>
        <h1 className="text-5xl font-bold text-white md:text-7xl">⚡ Elec<span className="text-yellow-400">Plan</span></h1>
        <p className="mt-5 max-w-xl text-lg text-slate-200 md:text-xl">Moins de clics. Plus de temps.<br />Schéma unifilaire, plan, devis et factures en quelques minutes.</p>
        <button type="button" onClick={descendre} className="mt-9 rounded-xl bg-yellow-400 px-8 py-3 text-base font-semibold text-slate-900 hover:bg-yellow-300">Se connecter</button>
        <button type="button" onClick={descendre} aria-label="Descendre vers la connexion" className="absolute bottom-6 animate-bounce text-3xl text-white/70">↓</button>
      </section>

      <section id="connexion" ref={zone} className="flex min-h-[100svh] flex-col items-center justify-center p-5">
      <div className={"flex w-full flex-col items-center transition-all duration-700 " + (vu ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0")}>

      <div className="mb-8 text-center">
        <p className="text-4xl font-bold text-white">
          ⚡ Elec<span className="text-yellow-400">Plan</span>
        </p>

        <p className="mt-3 text-sm text-slate-300">
          Votre assistant électrique professionnel
        </p>
      </div>

      <form
        onSubmit={authentification}
        className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl"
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

      {demo && (
        <section className="mt-8 w-full max-w-md">
          {!demoOuverte ? (
            <button type="button" onClick={() => setDemoOuverte(true)} className="flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-600 bg-white/5 p-4 text-white hover:bg-white/10">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-yellow-400 text-lg text-slate-900">▶</span>
              <span className="text-left"><b className="block">Voir la démonstration</b><span className="text-xs text-slate-300">Animation de 40 secondes (illustration)</span></span>
            </button>
          ) : demo.type === "video" ? (
            <video src={demo.src} controls autoPlay playsInline preload="none" className="w-full rounded-2xl bg-black" />
          ) : (
            <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
              <iframe src={demo.src} title="Démonstration ElecPlan" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="h-full w-full border-0" />
            </div>
          )}
        </section>
      )}

      <p className="mt-8 text-center text-xs text-slate-400">
        ElecPlan — Conçu pour les électriciens belges
      </p>

      </div>
      </section>
    </main>
  );
}

