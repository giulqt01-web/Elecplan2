
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

export default function LoginPage() {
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
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#101e32] p-5 text-slate-900">

      <div className="mb-8 text-center">
        <h1 className="text-4xl font-bold text-white">
          ⚡ Elec<span className="text-yellow-400">Plan</span>
        </h1>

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

      <p className="mt-8 text-center text-xs text-slate-400">
        ElecPlan — Conçu pour les électriciens belges
      </p>

    </main>
  );
}

