// Moteur de règles RGIE (installations domestiques NEUVES). Chaque règle cite sa source.
// ATTENTION : sources secondaires (livre blanc Vinçotte éd. 2019/2020, extrait de l'AR publié par Volta).
// À confirmer au Livre 1 RGIE (éd. 2026) avant toute utilisation professionnelle. Aucune certification.
import { verifierCalibre, type ProfilRGIE } from './rgie.ts';
import { symboleRgie } from './rgie-symbols.ts';

export type EtatRegle = 'ok' | 'alerte' | 'manuel' | 'incomplet';
export type ResultatRegle = { code: string; titre: string; cible: string; etat: EtatRegle; detail: string; reference: string; source: string; fiabilite: string };
export type DdrR = { id: string; nom: string; parent_id?: string | null; arrivee_generale?: boolean | null; calibre: number; sensibilite: number; type: string };
export type CircuitR = { id: string; repere: string; nom?: string; type_circuit?: string | null; differentiel_id: string | null; calibre: number; section: number };
export type PointR = { id: string; circuit_id: string; type_point: string; quantite: number };
export type Entree = { ddrs: DdrR[]; circuits: CircuitR[]; points: PointR[] };

const SRC_VINCOTTE = 'https://www.vincotte.be/home/assets/files/publications/Vinçotte_Whitepaper_RGIE_2019_v2.pdf';
const SRC_VOLTA = 'https://www.volta-org.be/media/lnwpmqp2/rgie_kb_5_mars.pdf';
const FIABILITE = 'Source secondaire : à confirmer au Livre 1 RGIE (éd. 2026)';
const META = {
  PRISES_MAX_8: { titre: 'Maximum 8 socles de prise par circuit', reference: 'Vinçotte, livre blanc RGIE, §7 « Prises, interrupteurs, éclairage », p. ≈15-16 (circuit mixte : chaque point lumineux compte comme une prise)', source: SRC_VINCOTTE },
  DDR30_MAX_8_CIRCUITS: { titre: 'Maximum 8 circuits terminaux par différentiel 30 mA', reference: 'Extrait RGIE publié par Volta (AR du 5 mars) ; rattachement au point 4.2.4.3 déduit, non confirmé', source: SRC_VOLTA },
  SECTION_MIN: { titre: 'Section minimale du circuit', reference: 'Vinçotte, livre blanc RGIE, §6 « Canalisations », p. ≈12-14 (éclairage 1,5 mm² ; prises et mixte 2,5 mm²)', source: SRC_VINCOTTE },
  ECLAIRAGE_MIN_2: { titre: 'Au moins deux circuits d\'éclairage', reference: 'Vinçotte, livre blanc RGIE, §7, p. ≈15-16 (dérogation : un seul circuit admis pour les installations antérieures au 01/10/1981)', source: SRC_VINCOTTE },
  DDR_ORIGINE: { titre: 'Différentiel d\'origine : ≤ 300 mA, ≥ 40 A, type A', reference: 'Vinçotte, livre blanc RGIE, §4 « Différentiels », p. ≈9-10', source: SRC_VINCOTTE },
  TERMINAUX_30MA: { titre: 'Prises et éclairage derrière un différentiel ≤ 30 mA', reference: 'Extrait RGIE publié par Volta (AR du 5 mars) ; vaut pour les prises non destinées à des appareils fixes. Si résistance de terre > 30 Ω : deux différentiels 30 mA minimum et 100 mA en amont', source: SRC_VOLTA },
} as const;
const mk = (code: keyof typeof META | 'DJ_MAX', cible: string, etat: EtatRegle, detail: string, m?: { titre: string; reference: string; source: string }): ResultatRegle =>
  ({ code, cible, etat, detail, fiabilite: FIABILITE, ...(m ?? META[code as keyof typeof META]) });

const typeCircuit = (c: CircuitR) => { const t = (c.type_circuit || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  return t === 'prises' ? 'prises' : t === 'eclairage' ? 'eclairage' : t === 'mixte' ? 'mixte' : t === 'specialise' ? 'specialise' : 'inconnu'; };
const kind = (t: string) => symboleRgie(t).kind as string;
const qte = (p: PointR) => (Number.isFinite(p.quantite) && p.quantite > 0 ? p.quantite : 1);

export function evaluerRegles(e: Entree, profil: ProfilRGIE): ResultatRegle[] {
  if (profil !== 'neuf') {
    const detail = 'Installation existante ou profil inconnu : des dérogations existent (ex. plus de 8 prises par circuit, un seul circuit d\'éclairage avant le 01/10/1981). À examiner manuellement.';
    return (Object.keys(META) as (keyof typeof META)[]).map(k => mk(k, 'Installation', 'manuel', detail));
  }
  const out: ResultatRegle[] = []; const byDdr = new Map(e.ddrs.map(d => [d.id, d]));

  for (const c of e.circuits) {
    const pts = e.points.filter(p => p.circuit_id === c.id); const t = typeCircuit(c);
    const socles = pts.filter(p => kind(p.type_point) === 'prise').reduce((s, p) => s + qte(p), 0);
    const lum = pts.filter(p => ['lampe', 'applique'].includes(kind(p.type_point))).reduce((s, p) => s + qte(p), 0);
    const n = socles + (t === 'mixte' ? lum : 0);
    out.push(mk('PRISES_MAX_8', c.repere, n > 8 ? 'alerte' : 'ok', `${c.repere} : ${n} socle(s)${t === 'mixte' ? ' (points lumineux inclus)' : ''}, maximum 8.`));
    if (!Number.isFinite(c.section) || c.section <= 0) out.push(mk('SECTION_MIN', c.repere, 'incomplet', `${c.repere} : section manquante.`));
    else if (t === 'prises' || t === 'mixte') out.push(mk('SECTION_MIN', c.repere, c.section >= 2.5 ? 'ok' : 'alerte', `${c.repere} : ${c.section} mm², minimum 2,5 mm² pour ce type de circuit.`));
    else if (t === 'eclairage') out.push(mk('SECTION_MIN', c.repere, c.section >= 1.5 ? 'ok' : 'alerte', `${c.repere} : ${c.section} mm², minimum 1,5 mm² pour l'éclairage.`));
    else out.push(mk('SECTION_MIN', c.repere, 'manuel', `${c.repere} : circuit ${t === 'specialise' ? 'spécialisé (section selon l\'appareil)' : 'de type non renseigné'}.`));
    const dj = verifierCalibre({ section: c.section, calibre: c.calibre }, 'neuf');
    out.push({ code: 'DJ_MAX', cible: c.repere, etat: dj.etat, detail: `${c.repere} : ${dj.detail}`, titre: 'Calibre maximal selon la section', reference: dj.reference + ' ; concorde avec Vinçotte §5 p. ≈11', source: dj.source, fiabilite: 'Source primaire (Livre 1, éd. 2026) ; courant admissible non calculé' });
    if (['prises', 'eclairage', 'mixte'].includes(t)) {
      const d = c.differentiel_id ? byDdr.get(c.differentiel_id) : undefined;
      out.push(!d ? mk('TERMINAUX_30MA', c.repere, 'incomplet', `${c.repere} : différentiel amont non identifié.`)
        : mk('TERMINAUX_30MA', c.repere, d.sensibilite <= 30 ? 'ok' : 'alerte', `${c.repere} : alimenté par « ${d.nom} » (${d.sensibilite} mA).${d.sensibilite <= 30 ? '' : ' Exception possible pour des prises dédiées à des appareils fixes.'}`));
    }
  }
  for (const d of e.ddrs.filter(x => x.sensibilite <= 30)) {
    const n = e.circuits.filter(c => c.differentiel_id === d.id).length;
    out.push(mk('DDR30_MAX_8_CIRCUITS', d.nom, n > 8 ? 'alerte' : 'ok', `${d.nom} : ${n} circuit(s) terminal(aux), maximum 8.`));
  }
  const roots = e.ddrs.filter(d => d.arrivee_generale);
  if (!roots.length) out.push(mk('DDR_ORIGINE', 'Installation', 'incomplet', 'Aucune arrivée générale déclarée.'));
  for (const d of roots) {
    const t = String(d.type || '').toUpperCase().trim();
    if (!t || !Number.isFinite(d.sensibilite) || !Number.isFinite(d.calibre)) { out.push(mk('DDR_ORIGINE', d.nom, 'incomplet', `${d.nom} : caractéristiques incomplètes.`)); continue; }
    const bon = d.sensibilite <= 300 && d.calibre >= 40 && (t === 'A' || t === 'F' || t.startsWith('B'));
    out.push(mk('DDR_ORIGINE', d.nom, bon ? 'ok' : 'alerte', `${d.nom} : ${d.sensibilite} mA, ${d.calibre} A, type ${t} (attendu : ≤ 300 mA, ≥ 40 A, type A). Contrainte thermique 22,5 kA²s non contrôlée.`));
  }
  const aLumiere = e.points.some(p => ['lampe', 'applique'].includes(kind(p.type_point)));
  const nEcl = e.circuits.filter(c => typeCircuit(c) === 'eclairage').length;
  const nMixte = e.circuits.filter(c => typeCircuit(c) === 'mixte').length;
  out.push(!aLumiere ? mk('ECLAIRAGE_MIN_2', 'Installation', 'incomplet', 'Aucun point lumineux déclaré : contrôle impossible tant que l\'éclairage n\'est pas encodé.')
    : nEcl >= 2 ? mk('ECLAIRAGE_MIN_2', 'Installation', 'ok', `${nEcl} circuits d'éclairage.`)
    : mk('ECLAIRAGE_MIN_2', 'Installation', nMixte ? 'manuel' : 'alerte', `${nEcl} circuit(s) d'éclairage dédié(s)${nMixte ? ` et ${nMixte} circuit(s) mixte(s) : interprétation à confirmer` : ' : il en faut au moins deux'}.`));
  return out;
}
export const resume = (r: ResultatRegle[]) => ({ ok: r.filter(x => x.etat === 'ok').length, alerte: r.filter(x => x.etat === 'alerte').length, incomplet: r.filter(x => x.etat === 'incomplet').length, manuel: r.filter(x => x.etat === 'manuel').length });
