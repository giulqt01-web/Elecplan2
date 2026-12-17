import type { SupabaseClient } from "@supabase/supabase-js";
import { planSynchro, type Composition, type PointC } from "./composition";

// Aligne les points d'un circuit sur le contenu souhaité (supprime l'excédent, renumérote, rechaîne, insère le manquant).
export async function enregistrerContenu(db: SupabaseClient, circuitId: string, existants: PointC[], souhaite: Composition): Promise<void> {
  const plan = planSynchro(existants, souhaite, () => crypto.randomUUID());
  if (plan.supprimer.length) { const r = await db.from("points_electriques").delete().in("id", plan.supprimer); if (r.error) throw r.error; }
  for (const m of plan.maj) { const r = await db.from("points_electriques").update({ numero: m.numero, alimente_par: m.alimente_par }).eq("id", m.id); if (r.error) throw r.error; }
  if (plan.inserer.length) {
    const r = await db.from("points_electriques").insert(plan.inserer.map(p => ({ id: p.id, circuit_id: circuitId, numero: p.numero, type_point: p.type_point, quantite: 1, nom: "", piece: "", emplacement: "", etage: "", notes: "", alimente_par: p.alimente_par })));
    if (r.error) throw r.error;
  }
}
