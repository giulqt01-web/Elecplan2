// Données du dossier électrique imprimable (tableau des circuits, des différentiels, contenu des circuits).
// Pur et testable : aucune valeur inventée, les champs manquants sont signalés « non renseigné ».
import { compter, nombreSocles } from './composition.ts';
export type DdrD = { id: string; nom: string; calibre: number; sensibilite: number; poles: number; type: string; parent_id?: string | null; arrivee_generale?: boolean | null; position: number };
export type CircuitD = { id: string; repere: string; nom: string; type_circuit?: string | null; calibre: number; poles: number; courbe: string; type_cable?: string | null; section: number; nombre_conducteurs?: number | null; differentiel_id: string | null; position: number };
export type PointD = { id: string; circuit_id: string; numero: number; type_point: string; piece?: string | null; nom?: string | null; quantite?: number | null };
const NR = 'non renseigné';
const num = (n: number) => String(n).replace('.', ',');
export function contenuTexte(points: { type_point: string; quantite?: number | null }[]): string {
  const c = compter(points); const k = Object.keys(c);
  return k.length ? k.map(t => `${c[t]} × ${t}`).join(' · ') : 'aucun point encodé';
}
export function lignesDifferentiels(ddrs: DdrD[], circuits: CircuitD[]) {
  return [...ddrs].sort((a, b) => a.position - b.position).map(d => ({
    id: d.id, nom: d.nom,
    caracteristiques: `${d.poles}P ${d.calibre} A · ${d.sensibilite} mA · type ${d.type}`,
    amont: d.arrivee_generale ? 'Arrivée générale' : d.parent_id ? (ddrs.find(x => x.id === d.parent_id)?.nom ?? NR) : NR,
    nbCircuits: circuits.filter(c => c.differentiel_id === d.id).length,
  }));
}
export function lignesCircuits(ddrs: DdrD[], circuits: CircuitD[], points: PointD[]) {
  return [...circuits].sort((a, b) => a.position - b.position).map(c => {
    const pts = points.filter(p => p.circuit_id === c.id);
    const d = ddrs.find(x => x.id === c.differentiel_id);
    const cable = c.type_cable && c.nombre_conducteurs ? `${c.type_cable} ${c.nombre_conducteurs}x${num(c.section)}` : c.type_cable ? `${c.type_cable} ${num(c.section)} mm²` : `${num(c.section)} mm²`;
    return {
      id: c.id, repere: c.repere, nom: c.nom, type: c.type_circuit || NR,
      protection: `${c.poles}P ${c.courbe}${c.calibre} A`, cable,
      differentiel: d ? `${d.nom} (${d.sensibilite} mA)` : NR,
      nbPoints: pts.length, socles: nombreSocles(compter(pts)), contenu: contenuTexte(pts),
    };
  });
}
export function lignesPoints(circuits: CircuitD[], points: PointD[]) {
  return [...circuits].sort((a, b) => a.position - b.position).flatMap(c => points.filter(p => p.circuit_id === c.id).sort((a, b) => a.numero - b.numero).map(p => ({ id: p.id, ref: `${c.repere}${p.numero}`, circuit: c.nom, type: p.type_point, piece: p.piece || '', nom: p.nom || '' })));
}
