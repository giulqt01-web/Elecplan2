// Transforme une Installation générée en lignes prêtes pour Supabase (identifiants réels + positions sur rail).
import type { Installation } from './generateur.ts';
import { poserModules } from './pose-modules.ts';
export type Capacite = { nombre_rangees: number; modules_par_rangee: number };
export function planEnregistrement(inst: Installation, coffretId: string, cap: Capacite, newId: () => string) {
  const largeur = (poles: number) => (poles >= 2 ? 2 : 1);
  // Ordre sur le rail : chaque différentiel suivi de ses circuits.
  const apps = inst.ddrs.flatMap(d => [{ id: d.id, largeur: largeur(d.poles) }, ...inst.circuits.filter(c => c.differentiel_id === d.id).map(c => ({ id: c.id, largeur: largeur(c.poles) }))]);
  const pose = poserModules(apps, cap.nombre_rangees, cap.modules_par_rangee);
  if ('erreur' in pose) return { erreur: pose.erreur } as const;
  const map = new Map<string, string>(); const id = (t: string) => { if (!map.has(t)) map.set(t, newId()); return map.get(t)!; };
  const differentiels = inst.ddrs.map(d => ({ id: id(d.id), coffret_id: coffretId, nom: d.nom, calibre: d.calibre, poles: d.poles, position: pose.positions[d.id], largeur_modules: largeur(d.poles), sensibilite: d.sensibilite, type: d.type, parent_id: d.parent_id ? id(d.parent_id) : null, arrivee_generale: d.arrivee_generale }));
  const circuits = inst.circuits.map(c => ({ id: id(c.id), coffret_id: coffretId, nom: c.nom, calibre: c.calibre, poles: c.poles, position: pose.positions[c.id], largeur_modules: largeur(c.poles), repere: c.repere, courbe: c.courbe, differentiel_id: id(c.differentiel_id), section: c.section, type_circuit: c.type_circuit, type_cable: c.type_cable, nombre_conducteurs: c.nombre_conducteurs }));
  const points = inst.points.map(p => ({ id: id(p.id), circuit_id: id(p.circuit_id), numero: p.numero, type_point: p.type_point, quantite: p.quantite, piece: p.piece, nom: '', emplacement: '', etage: '', notes: '', alimente_par: p.alimente_par ? id(p.alimente_par) : null }));
  return { differentiels, circuits, points } as const;
}
