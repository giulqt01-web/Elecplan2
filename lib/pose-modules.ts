// Pose des appareils sur les rangées DIN : un appareil ne chevauche jamais deux rangées.
// Positions numérotées de 1 à rangees*parRangee, comme dans app/coffrets/page.tsx.
export type Appareil = { id: string; largeur: number };
export type Pose = { positions: Record<string, number> } | { erreur: string };
export function poserModules(apps: Appareil[], rangees: number, parRangee: number): Pose {
  if (![rangees, parRangee].every(n => Number.isInteger(n) && n > 0)) return { erreur: 'Dimensions du coffret invalides.' };
  const positions: Record<string, number> = {}; let cur = 1;
  for (const a of apps) {
    if (!Number.isInteger(a.largeur) || a.largeur < 1 || a.largeur > parRangee) return { erreur: `Largeur invalide pour ${a.id}.` };
    if ((cur - 1) % parRangee + a.largeur > parRangee) cur += parRangee - (cur - 1) % parRangee;
    if (cur + a.largeur - 1 > rangees * parRangee) return { erreur: `Coffret trop petit : ${rangees * parRangee} modules disponibles, il en faut davantage.` };
    positions[a.id] = cur; cur += a.largeur;
  }
  return { positions };
}
