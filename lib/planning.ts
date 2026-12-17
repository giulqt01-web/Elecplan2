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
