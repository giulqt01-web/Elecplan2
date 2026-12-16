export type ProfilRGIE = 'inconnu' | 'neuf' | 'existant';
export type EtatRGIE = 'ok' | 'alerte' | 'incomplet' | 'manuel';
export const sourceRGIE = 'https://economie.fgov.be/sites/default/files/Files/Publications/files/RGIE-Annexe-Livre-1-Installations-a-basse-tenstion-et-a-tres-basse-tension-2026.pdf';
export type ResultatRGIE = { code: string; titre: string; detail: string; etat: EtatRGIE; reference: string; source: string };
const limites: Record<number, number> = {0.5:4,0.75:6,1:10,1.5:16,2.5:20,4:25,6:40,10:63,16:80,25:100,35:125};
// Uniquement disjoncteurs domestiques déclarés, sans dérogation. Aucun calcul Iz.
export function verifierCalibre(c: {section?: number|null; calibre?: number|null}, profil: ProfilRGIE): ResultatRGIE {
 const base = {code:'DJ_MAX',titre:'Calibre / section',reference:'Livre 1 (édition 2026), tableau 4.11, p. 117',source:sourceRGIE+'#page=129'};
 if(profil !== 'neuf') return {...base,etat:'manuel',detail:'Applicabilité du référentiel et éventuelles dérogations à examiner.'};
 const s=c.section, a=c.calibre;
 if(typeof s!=='number'||typeof a!=='number'||!Number.isFinite(s)||!Number.isFinite(a)||s<=0||a<=0) return {...base,etat:'incomplet',detail:'Section et calibre positifs nécessaires.'};
 const max=limites[s];
 if(max===undefined) return {...base,etat:'manuel',detail:'Section non couverte par ce tableau automatisé.'};
 return {...base,etat:a>max?'alerte':'ok',detail:`${s} mm² : ${a} A déclarés, plafond du tableau ${max} A. Vérifier également le courant admissible, le mode de pose et les autres prescriptions.`};
}
