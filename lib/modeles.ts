// Modèles de départ et reprise d'un chantier existant pour remplir le questionnaire du générateur.
// Les nombres des modèles intégrés sont des EXEMPLES de départ à ajuster (pas une exigence du RGIE) ; calibres et protections restent décidés par le générateur et par l'utilisateur.
import type { PieceQ } from './generateur.ts';
import { typeDePiece } from './dictee.ts';

export type Modele = { id: string; nom: string; pieces: PieceQ[]; dedies: string[] };
const P = (nom: string, type: PieceQ['type'], prises: number, lumieres: number, interrupteurs = 1): PieceQ => ({ nom, type, prises, lumieres, interrupteurs });

export const MODELES: Modele[] = [
  { id: 'app1', nom: 'Appartement 1 chambre', dedies: ['Four', 'Plaque de cuisson', 'Lave-vaisselle', 'Lave-linge'],
    pieces: [P('Hall', 'hall', 2, 1), P('Séjour', 'sejour', 6, 2), P('Cuisine', 'cuisine', 6, 2), P('Chambre', 'chambre', 4, 1), P('Salle de bain', 'sdb', 2, 1), P('WC', 'wc', 1, 1)] },
  { id: 'app2', nom: 'Appartement 2 chambres', dedies: ['Four', 'Plaque de cuisson', 'Lave-vaisselle', 'Lave-linge'],
    pieces: [P('Hall', 'hall', 2, 1), P('Séjour', 'sejour', 6, 2), P('Cuisine', 'cuisine', 6, 2), P('Chambre 1', 'chambre', 4, 1), P('Chambre 2', 'chambre', 4, 1), P('Salle de bain', 'sdb', 2, 1), P('WC', 'wc', 1, 1)] },
  { id: 'mai3', nom: 'Maison 3 chambres', dedies: ['Four', 'Plaque de cuisson', 'Lave-vaisselle', 'Lave-linge', 'Sèche-linge', 'Chaudière'],
    pieces: [P('Hall', 'hall', 2, 1), P('Séjour', 'sejour', 8, 3), P('Cuisine', 'cuisine', 8, 3), P('Chambre 1', 'chambre', 4, 1), P('Chambre 2', 'chambre', 4, 1), P('Chambre 3', 'chambre', 4, 1), P('Salle de bain', 'sdb', 2, 1), P('WC', 'wc', 1, 1), P('Buanderie', 'autre', 3, 1), P('Garage', 'autre', 3, 1)] },
  { id: 'cuis', nom: 'Cuisine seule', dedies: ['Four', 'Plaque de cuisson', 'Lave-vaisselle'], pieces: [P('Cuisine', 'cuisine', 8, 3)] },
];

type Pt = { circuit_id: string; type_point: string; piece?: string | null };
type Ci = { id: string; nom: string; type_circuit?: string | null };
const reLum = /plafonnier|spot|applique|lumi|lampe|luminaire|clairage|led/i;
const reInter = /allumage|interrupteur|va-et-vient|variateur|bouton|poussoir|commande/i;
const rePrise = /prise/i;

/** Reconstitue pièces et appareils dédiés à partir des circuits/points déjà enregistrés d'un chantier. */
export function depuisChantier(circuits: Ci[], points: Pt[]): { pieces: PieceQ[]; dedies: string[] } {
  const specialises = new Set(circuits.filter(c => c.type_circuit === 'Spécialisé').map(c => c.id));
  const dedies = circuits.filter(c => specialises.has(c.id)).map(c => c.nom.trim()).filter(Boolean);
  const par = new Map<string, PieceQ>();
  for (const p of points) {
    if (specialises.has(p.circuit_id)) continue;
    const nom = (p.piece || '').trim() || 'Pièce'; // points sans pièce renseignée
    const q = par.get(nom) ?? { nom, type: typeDePiece(nom), prises: 0, lumieres: 0, interrupteurs: 0 };
    if (rePrise.test(p.type_point)) q.prises++; else if (reInter.test(p.type_point)) q.interrupteurs = (q.interrupteurs ?? 0) + 1; else if (reLum.test(p.type_point)) q.lumieres++;
    par.set(nom, q);
  }
  return { pieces: [...par.values()].filter(q => q.prises + q.lumieres > 0), dedies: [...new Set(dedies)] };
}
