// Contenu d'un circuit : l'électricien dit « 1 prise double, 2 prises triples, 3 lampes, 1 bouton-poussoir »
// et les points électriques (donc le schéma unifilaire) en sont déduits, chaînés dans l'ordre.
import { symboleRgie } from './rgie-symbols.ts';
export type Composition = Record<string, number>;
export const CATALOGUE = [
  { groupe: 'Prises', types: ['Prise simple', 'Prise double', 'Prise triple', 'Prise quadruple', 'Prise étanche'] },
  { groupe: 'Éclairage', types: ['Plafonnier', 'Applique', 'Spot'] },
  { groupe: 'Commandes', types: ['Simple allumage', 'Double allumage', 'Va-et-vient', 'Permutateur', 'Bouton-poussoir'] },
  { groupe: 'Autres', types: ['Sonnette', 'Domotique', 'Détecteur de mouvement', 'Prise data'] },
] as const;
export const TYPES_CATALOGUE: string[] = CATALOGUE.flatMap(g => [...g.types]);
const rang = (t: string) => { const i = TYPES_CATALOGUE.indexOf(t); return i < 0 ? 999 : i; };
export type PointC = { id: string; numero: number; type_point: string; alimente_par: string | null };

export function compter(points: { type_point: string; quantite?: number | null }[]): Composition {
  const o: Composition = {};
  for (const p of points) { const q = p.quantite && p.quantite > 0 ? p.quantite : 1; o[p.type_point] = (o[p.type_point] || 0) + q; }
  return o;
}
/** Nombre de socles de prise (une prise double = 2 socles, triple = 3…). */
export function nombreSocles(c: Composition): number {
  let n = 0;
  for (const [t, q] of Object.entries(c)) { const s = symboleRgie(t); if (s.kind === 'prise') n += s.count * q; }
  return n;
}
export function verifierContenu(typeCircuit: string, c: Composition, maxSocles = 8): string[] {
  const w: string[] = [];
  const socles = nombreSocles(c);
  if (socles > maxSocles) w.push(`${socles} socles de prise sur ce circuit : le maximum usuel est ${maxSocles} (une prise double compte pour 2) — à confirmer au Livre 1 RGIE 2026.`);
  if (typeCircuit === 'Éclairage' && socles > 0) w.push('Des prises sont placées sur un circuit « Éclairage » : changer le type de circuit en « Mixte » si c\'est voulu.');
  if (typeCircuit === 'Prises' && Object.entries(c).some(([t, q]) => q > 0 && ['lampe', 'applique'].includes(symboleRgie(t).kind))) w.push('Des luminaires sont placés sur un circuit « Prises » : vérifier le type de circuit.');
  return w;
}
/**
 * Compare les points existants du circuit à la composition souhaitée.
 * Les points conservés gardent leur nom/pièce ; les surplus sont retirés par la fin ; les nouveaux sont ajoutés
 * à la suite (ordre du catalogue). Renumérote 1..n et recâble en chaîne.
 * À appliquer dans cet ordre : supprimer, puis maj (ordre croissant), puis inserer.
 */
export function planSynchro(existants: PointC[], souhaite: Composition, newId: () => string) {
  const tri = [...existants].sort((a, b) => a.numero - b.numero);
  const vus: Composition = {};
  const gardes: PointC[] = []; const supprimer: string[] = [];
  for (const p of tri) {
    vus[p.type_point] = (vus[p.type_point] || 0) + 1;
    if (vus[p.type_point] <= (souhaite[p.type_point] || 0)) gardes.push(p); else supprimer.push(p.id);
  }
  const nouveaux: { id: string; type_point: string }[] = [];
  for (const t of Object.keys(souhaite).sort((a, b) => rang(a) - rang(b))) {
    const manque = (souhaite[t] || 0) - (vus[t] && vus[t] <= (souhaite[t] || 0) ? vus[t] : Math.min(vus[t] || 0, souhaite[t] || 0));
    for (let i = 0; i < manque; i++) nouveaux.push({ id: newId(), type_point: t });
  }
  const suite = [...gardes.map(p => ({ id: p.id, type_point: p.type_point, numero: p.numero, alimente_par: p.alimente_par as string | null, ancien: true })), ...nouveaux.map(n => ({ ...n, numero: 0, alimente_par: null as string | null, ancien: false }))];
  const maj: { id: string; numero: number; alimente_par: string | null }[] = [];
  const inserer: { id: string; numero: number; type_point: string; alimente_par: string | null }[] = [];
  suite.forEach((p, i) => {
    const numero = i + 1; const amont = i === 0 ? null : suite[i - 1].id;
    if (p.ancien) { if (p.numero !== numero || p.alimente_par !== amont) maj.push({ id: p.id, numero, alimente_par: amont }); }
    else inserer.push({ id: p.id, numero, type_point: p.type_point, alimente_par: amont });
  });
  maj.sort((a, b) => a.numero - b.numero);
  return { supprimer, maj, inserer };
}
