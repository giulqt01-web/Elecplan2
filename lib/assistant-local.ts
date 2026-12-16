import { verifierCalibre, type ProfilRGIE } from './rgie';
export type CircuitAssistant = { repere?: string|null; section?: number|null; calibre?: number|null };
export function analyserCircuits(circuits: CircuitAssistant[], profil: ProfilRGIE) {
 return circuits.map((c,i)=>({repere:c.repere || `Circuit ${i+1}`, ...verifierCalibre(c,profil)}));
}
export function expliquer(etat: string) {
 switch(etat){case 'alerte': return 'Vérifier le dimensionnement et la protection avant toute modification. Ne pas augmenter la section ou changer le calibre sans étude.';case 'ok':return 'Le plafond du tableau est respecté pour ce seul critère. Cela ne démontre pas la conformité globale.';case 'incomplet':return 'Compléter les caractéristiques à partir des documents ou du matériel vérifié.';default:return 'Faire vérifier les prescriptions applicables et les éventuelles dérogations.';}
}
