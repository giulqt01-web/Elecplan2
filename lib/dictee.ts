// Analyse locale (gratuite, sans IA) d'une description libre écrite ou dictée :
// « séjour 6 prises 2 lumières, cuisine 8 prises 3 spots four lave-vaisselle, 2 chambres 4 prises, wc »
// Elle ne remplit que le questionnaire (pièces, nombres, appareils dédiés) ; calibres et protections restent aux règles et à l'utilisateur.
import type { PieceQ, TypePiece } from './generateur.ts';

export type Dictee = { pieces: PieceQ[]; dedies: string[]; notes: string[] };

const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MOTS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20 };
const nombreDe = (m: string) => (/^\d+$/.test(m) ? Number(m) : MOTS[m] ?? NaN);
const NB = '(\\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt)';

const PIECES: { re: RegExp; type: TypePiece; nom: string; prises: number; lumieres: number }[] = [
  { re: /\b(sejour|salon|living|salle a manger)s?\b/, type: 'sejour', nom: 'Séjour', prises: 6, lumieres: 1 },
  { re: /\bcuisines?\b/, type: 'cuisine', nom: 'Cuisine', prises: 6, lumieres: 1 },
  { re: /\bchambres?\b/, type: 'chambre', nom: 'Chambre', prises: 4, lumieres: 1 },
  { re: /\b(sdb|salles? de bains?|salles? d'?eau|douche)\b/, type: 'sdb', nom: 'Salle de bain', prises: 2, lumieres: 1 },
  { re: /\b(wc|toilettes?)\b/, type: 'wc', nom: 'WC', prises: 1, lumieres: 1 },
  { re: /\b(hall|entree|couloir|palier|degagement)s?\b/, type: 'hall', nom: 'Hall', prises: 2, lumieres: 1 },
  { re: /\b(bureau|cave|garage|buanderie|grenier|terrasse|jardin|dressing|mezzanine|veranda)x?\b/, type: 'autre', nom: '', prises: 2, lumieres: 1 },
];
const APPAREILS: [RegExp, string][] = [
  [/\bplaques?( de cuisson| induction| vitroceramique)?\b/, 'Plaque de cuisson'], [/\bcuisiniere\b/, 'Cuisinière'], [/\bfours?\b/, 'Four'],
  [/\blave[- ]?vaisselle\b/, 'Lave-vaisselle'], [/\blave[- ]?linge\b/, 'Lave-linge'], [/\b(seche[- ]?linge|sechoir)\b/, 'Sèche-linge'],
  [/\bchaudiere\b/, 'Chaudière'], [/\bpompe a chaleur|\bpac\b/, 'Pompe à chaleur'], [/\bborne\b/, 'Borne de recharge'], [/\b(boiler|chauffe[- ]?eau)\b/, 'Boiler'],
  [/\b(climatisation|clim)\b/, 'Climatisation'], [/\b(congelateur)\b/, 'Congélateur'],
];
const LUMIERES = '(?:lumieres?|spots?|plafonniers?|appliques?|points? lumineux|luminaires?|lampes?)';

export function analyserDescription(texte: string): Dictee {
  const notes: string[] = []; const pieces: PieceQ[] = []; const dedies: string[] = [];
  const brut = sansAccent(texte).replace(/\s+/g, ' ').trim();
  if (!brut) return { pieces, dedies, notes };
  const segments = brut.split(/[,;.\n]| puis | ensuite /).map(s => s.trim()).filter(Boolean);
  const compteur: Record<string, number> = {};
  for (const seg of segments) {
    for (const [re, nom] of APPAREILS) if (re.test(seg) && !dedies.includes(nom)) dedies.push(nom);
    const def = PIECES.find(p => p.re.test(seg)); if (!def) continue;
    const mot = seg.match(def.re)![0];
    // « 2 chambres » : le nombre juste avant le nom de pièce
    const avant = seg.match(new RegExp(`${NB} (?:grandes? |petites? )?${mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    const copies = avant && /s$|x$/.test(mot) ? Math.min(10, Math.max(1, nombreDe(avant[1]) || 1)) : 1;
    const p = seg.match(new RegExp(`${NB} prises?`)), l = seg.match(new RegExp(`${NB} ${LUMIERES}`));
    const prises = p ? nombreDe(p[1]) : def.prises, lumieres = l ? nombreDe(l[1]) : def.lumieres;
    const nom = def.nom || mot.charAt(0).toUpperCase() + mot.slice(1);
    if (!p || !l) notes.push(`${nom} : ${!p ? `${def.prises} prises` : ''}${!p && !l ? ' et ' : ''}${!l ? `${def.lumieres} point(s) lumineux` : ''} par défaut (non précisé).`);
    for (let k = 0; k < copies; k++) {
      compteur[nom] = (compteur[nom] || 0) + 1;
      pieces.push({ nom: copies > 1 || (compteur[nom] > 1) ? `${nom} ${compteur[nom]}` : nom, type: def.type, prises, lumieres, interrupteurs: 1 });
    }
  }
  // Une pièce répétée dans des segments différents : on numérote proprement.
  for (const [nom, n] of Object.entries(compteur)) if (n > 1) { let i = 0; for (const p of pieces) if (p.nom === nom || p.nom.startsWith(nom + ' ')) p.nom = `${nom} ${++i}`; }
  if (!pieces.length && !dedies.length) notes.push('Aucune pièce reconnue : écrivez par exemple « séjour 6 prises 2 lumières, cuisine 8 prises, 2 chambres ».');
  return { pieces, dedies, notes };
}

/** Type de pièce déduit d'un nom (« Chambre 2 » → chambre) ; « autre » si inconnu. */
export function typeDePiece(nom: string): TypePiece {
  const b = sansAccent(nom);
  return PIECES.find(p => p.re.test(b))?.type ?? 'autre';
}
