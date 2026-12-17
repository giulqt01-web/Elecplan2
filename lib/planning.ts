// Calculs du planning (dates locales de l'appareil). Aucune donnée métier ici.
export type Intervention = { id: string; titre: string; debut: string; fin: string; termine: boolean };

export function jourSansHeure(d: Date): Date { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
export function ajouterJours(d: Date, n: number): Date { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
export function debutSemaine(d: Date): Date { const x = jourSansHeure(d); return ajouterJours(x, -((x.getDay() + 6) % 7)); }
const p2 = (n: number) => String(n).padStart(2, '0');
export function cleJour(d: Date): string { return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }
export function versLocal(iso: string): { date: string; heure: string } { const d = new Date(iso); return { date: cleJour(d), heure: `${p2(d.getHours())}:${p2(d.getMinutes())}` }; }
export function depuisLocal(date: string, heure: string): string { return new Date(`${date}T${heure}`).toISOString(); }

/** Vrai si l'intervention touche (même en partie) le jour donné. */
export function toucheJour(it: { debut: string; fin: string }, jour: Date): boolean {
  const a = jourSansHeure(jour).getTime(), b = ajouterJours(jour, 1).getTime();
  return Date.parse(it.debut) < b && Date.parse(it.fin) > a;
}
/** Interventions non terminées qui se chevauchent avec la plage proposée. */
export function enConflit<T extends Intervention>(items: T[], debut: string, fin: string, ignorerId?: string | null): T[] {
  const s = Date.parse(debut), e = Date.parse(fin);
  return items.filter(i => i.id !== ignorerId && !i.termine && Date.parse(i.debut) < e && s < Date.parse(i.fin));
}
export type Saisie = { titre: string; date: string; heureDebut: string; dateFin: string; heureFin: string };
/** Message d'erreur, ou null si la saisie est valide. */
export function validerSaisie(s: Saisie): string | null {
  if (!s.titre.trim()) return 'Donnez un titre à l’intervention.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date) || !/^\d{4}-\d{2}-\d{2}$/.test(s.dateFin) || !/^\d{2}:\d{2}$/.test(s.heureDebut) || !/^\d{2}:\d{2}$/.test(s.heureFin)) return 'Date ou heure manquante.';
  const d = Date.parse(`${s.date}T${s.heureDebut}`), f = Date.parse(`${s.dateFin}T${s.heureFin}`);
  if (!Number.isFinite(d) || !Number.isFinite(f)) return 'Date ou heure invalide.';
  if (f <= d) return 'La fin doit être après le début.';
  return null;
}

export type Rapide = { heureDebut: string; heureFin: string; titre: string };
const hhmm = (h: number, m: number) => `${p2(h)}:${p2(m)}`;
/**
 * Saisie rapide : « 10h chantier bxl 16h devis Waterloo 18h30-19h30 devis La Louvière ».
 * Chaque heure démarre une ligne ; sans heure de fin, durée par défaut 1 h. Renvoie null si le texte est inutilisable.
 */
export function analyserSaisieRapide(texte: string): Rapide[] | null {
  const re = /(?:^|\s)(\d{1,2})\s*[h:]\s*(\d{2})?(?:\s*(?:-|–|à)\s*(\d{1,2})\s*[h:]\s*(\d{2})?)?(?=\s|$)/gi;
  const reperes: { index: number; fin: number; h: number; m: number; h2?: number; m2?: number }[] = [];
  let r: RegExpExecArray | null;
  while ((r = re.exec(texte))) reperes.push({ index: r.index, fin: r.index + r[0].length, h: +r[1], m: r[2] ? +r[2] : 0, h2: r[3] ? +r[3] : undefined, m2: r[4] ? +r[4] : 0 });
  if (!reperes.length || texte.slice(0, reperes[0].index).trim()) return null;
  const out: Rapide[] = [];
  for (let i = 0; i < reperes.length; i++) {
    const t = reperes[i];
    const titre = texte.slice(t.fin, i + 1 < reperes.length ? reperes[i + 1].index : undefined).trim();
    if (!titre || t.h > 23 || t.m > 59) return null;
    let fh: number, fm: number;
    if (t.h2 !== undefined) { if (t.h2 > 23 || (t.m2 ?? 0) > 59) return null; fh = t.h2; fm = t.m2 ?? 0; }
    else if (t.h < 23) { fh = t.h + 1; fm = t.m; } else { fh = 23; fm = 59; }
    if (fh * 60 + fm <= t.h * 60 + t.m) return null;
    out.push({ heureDebut: hhmm(t.h, t.m), heureFin: hhmm(fh, fm), titre });
  }
  return out;
}
