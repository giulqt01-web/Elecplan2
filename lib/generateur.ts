// Étape 2 : questionnaire -> circuits, protections, points chaînés.
// ATTENTION : PARAMETRES_REGLES est une hypothèse de travail, à faire valider par un électricien / organisme agréé.
// Aucune conformité RGIE n'est affirmée ; verifierCalibre() ne contrôle que le plafond du tableau 4.11.
import { nextReference } from './schema-layout.ts';
import { verifierCalibre, type ResultatRGIE } from './rgie.ts';
import { evaluerRegles, type ResultatRegle } from './regles-rgie.ts';

export const PARAMETRES_REGLES = {
  maxPrisesParCircuit: 8,          // SOURCÉ : Vinçotte §7 (voir regles-rgie.ts)
  maxCircuitsParDifferentiel30: 8, // SOURCÉ : extrait RGIE Volta
  minCircuitsEclairage: 2,         // SOURCÉ : Vinçotte §7 (installations neuves)
  lumieresParCircuitVise: 8,       // CHOIX DE CONCEPTION : aucune limite trouvée dans les sources consultées
  prises: { calibre: 20, section: 2.5, courbe: 'C', poles: 2, nombre_conducteurs: 3, type_cable: 'XVB' },
  eclairage: { calibre: 16, section: 1.5, courbe: 'C', poles: 2, nombre_conducteurs: 3, type_cable: 'XVB' },
  differentiel: { calibre: 40, sensibilite: 30, poles: 2, type: 'A' },
  general: { calibre: 40, sensibilite: 300, poles: 2, type: 'A' },
} as const;

export type TypePiece = 'sejour' | 'cuisine' | 'chambre' | 'sdb' | 'wc' | 'hall' | 'autre';
export type PieceQ = { nom: string; type: TypePiece; prises: number; lumieres: number; interrupteurs?: number };
export type DedieQ = { nom: string; calibre: number; section: number; poles?: number };
export type Questionnaire = { pieces: PieceQ[]; dedies?: DedieQ[]; differentielGeneral?: boolean };

export type DdrG = { id: string; nom: string; parent_id: string | null; arrivee_generale: boolean; position: number; calibre: number; sensibilite: number; poles: number; type: string };
export type CircuitG = { id: string; repere: string; nom: string; type_circuit: 'Prises' | 'Éclairage' | 'Spécialisé'; differentiel_id: string; position: number; calibre: number; poles: number; courbe: string; type_cable: string; section: number; nombre_conducteurs: number };
export type PointG = { id: string; circuit_id: string; numero: number; type_point: string; piece: string; quantite: number; alimente_par: string | null };
export type Installation = { ddrs: DdrG[]; circuits: CircuitG[]; points: PointG[]; controles: { circuit: string; resultat: ResultatRGIE }[]; regles: ResultatRegle[]; avertissements: string[] };

const entier = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100;

export function genererInstallation(q: Questionnaire): Installation {
  const R = PARAMETRES_REGLES; const avertissements: string[] = [];
  for (const p of q.pieces) if (![p.prises, p.lumieres, p.interrupteurs ?? 0].every(entier) || !p.nom.trim()) throw new Error(`Pièce invalide : ${p.nom || '(sans nom)'}`);
  const circuits: CircuitG[] = []; const points: PointG[] = []; const refs: string[] = [];
  let cpos = 1, pid = 1;
  const nouveauCircuit = (nom: string, type_circuit: CircuitG['type_circuit'], c: { calibre: number; section: number; courbe: string; poles: number; nombre_conducteurs: number; type_cable: string }) => {
    const repere = nextReference(refs); refs.push(repere);
    const circ: CircuitG = { id: `c-${repere}`, repere, nom, type_circuit, differentiel_id: '', position: cpos++, ...c };
    circuits.push(circ); return circ;
  };
  const ajouter = (c: CircuitG, type: string, piece: string, last: { v: string | null }, n: number) => {
    for (let i = 0; i < n; i++) {
      const numero = points.filter(p => p.circuit_id === c.id).length + 1; const id = `p-${pid++}`;
      points.push({ id, circuit_id: c.id, numero, type_point: type, piece, quantite: 1, alimente_par: last.v }); last.v = id;
    }
  };
  const prises = (nomBase: string, pieces: PieceQ[]) => {
    let circ: CircuitG | null = null; const last = { v: null as string | null }; let idx = 0;
    for (const p of pieces) for (let k = 0; k < p.prises; k++) {
      if (!circ || points.filter(x => x.circuit_id === circ!.id).length >= R.maxPrisesParCircuit) { idx++; circ = nouveauCircuit(`${nomBase} ${idx}`, 'Prises', R.prises); last.v = null; }
      ajouter(circ, 'Prise avec terre', p.nom, last, 1);
    }
  };
  prises('Prises cuisine', q.pieces.filter(p => p.type === 'cuisine'));   // cuisine à part : choix de conception, non imposé
  prises('Prises', q.pieces.filter(p => p.type !== 'cuisine'));
  // Éclairage : au moins 2 circuits dès qu'il y a 2 points lumineux ; les commandes suivent la 1re lampe de leur pièce.
  const n = q.pieces.reduce((s, p) => s + p.lumieres, 0);
  if (n > 0) {
    const k = n < 2 ? 1 : Math.max(R.minCircuitsEclairage, Math.ceil(n / R.lumieresParCircuitVise));
    const taille = Math.ceil(n / k); const utilises = Math.ceil(n / taille);
    const circs = Array.from({ length: utilises }, (_, i) => nouveauCircuit(`Éclairage ${i + 1}`, 'Éclairage', R.eclairage));
    const last = circs.map(() => ({ v: null as string | null })); let j = 0;
    for (const p of q.pieces) { if (p.lumieres <= 0) continue; const premier = Math.floor(j / taille);
      for (let t = 0; t < p.lumieres; t++, j++) { const ci = Math.floor(j / taille); ajouter(circs[ci], 'Plafonnier', p.nom, last[ci], 1); }
      ajouter(circs[premier], 'Simple allumage', p.nom, last[premier], p.interrupteurs ?? 1); }
  }
  for (const d of q.dedies ?? []) {
    const c = nouveauCircuit(d.nom, 'Spécialisé', { calibre: d.calibre, section: d.section, courbe: 'C', poles: d.poles ?? 2, nombre_conducteurs: 3, type_cable: 'XVB' });
    ajouter(c, 'Prise avec terre', d.nom, { v: null }, 1);
  }
  // Différentiels : 8 circuits terminaux maximum par différentiel 30 mA, répartis équitablement.
  const ddrs: DdrG[] = []; let pos = 1;
  const parent = q.differentielGeneral === false ? null : { id: 'ddr-g', nom: 'Différentiel général', parent_id: null, arrivee_generale: true, position: pos++, ...R.general };
  if (parent) ddrs.push(parent);
  const kd = Math.max(1, Math.ceil(circuits.length / R.maxCircuitsParDifferentiel30)); const par = Math.max(1, Math.ceil(circuits.length / kd));
  for (let i = 0; i < kd; i++) ddrs.push({ id: `ddr-${i + 1}`, nom: kd === 1 ? 'Différentiel 30 mA' : `Différentiel 30 mA n°${i + 1}`, parent_id: parent?.id ?? null, arrivee_generale: !parent, position: pos++, ...R.differentiel });
  circuits.forEach((c, i) => { c.differentiel_id = `ddr-${Math.floor(i / par) + 1}`; });

  const controles = circuits.map(c => ({ circuit: c.repere, resultat: verifierCalibre({ section: c.section, calibre: c.calibre }, 'neuf') }));
  const regles = evaluerRegles({ ddrs, circuits, points }, 'neuf');
  for (const r of regles) if (r.etat !== 'ok') avertissements.push(`${r.titre} — ${r.detail}`);
  avertissements.push('Choix de conception non imposés par le RGIE : cuisine sur circuit séparé, 8 points lumineux visés par circuit.');
  return { ddrs, circuits, points, controles, regles, avertissements };
}
