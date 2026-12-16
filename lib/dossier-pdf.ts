// Génération du dossier électrique en vrai fichier PDF (fonctionne aussi sur téléphone).
// Tableaux : texte vectoriel (jspdf-autotable). Schémas : images haute définition des planches SVG.
// Aucune donnée inventée : tout vient de lib/dossier.ts et de lib/regles-rgie.ts.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export type ImagePdf = { data: string; w: number; h: number };
export type LigneRegle = { etat: string; titre: string; detail: string; reference: string };
export type CoffretPdf = {
  nom: string; emplacement: string; alimentation: string;
  differentiels: { nom: string; caracteristiques: string; amont: string; nbCircuits: number }[];
  circuits: { repere: string; nom: string; type: string; protection: string; cable: string; differentiel: string; contenu: string; socles: number }[];
  points: { ref: string; circuit: string; type: string; piece: string; nom: string }[];
  regles: LigneRegle[]; resume: { ok: number; alerte: number; incomplet: number; manuel: number };
  avertissements: string[];
  schemas: ImagePdf[];
};
export type DossierPdf = {
  titre: string; adresse: string; client: string; nature: string; alimentation: string;
  installateur: string; date: string; coffrets: CoffretPdf[];
};

const CARTE: Record<string, string> = { '→': '->', '≥': '>=', '≤': '<=', '≈': '~', 'Ω': 'ohm', 'Δ': 'Delta', '✓': 'OK', '⚠': '!', ' ': ' ' };
// La police standard du PDF ne connaît que le jeu Windows-1252 : on remplace le reste proprement.
export function nettoyer(s: unknown): string {
  return String(s ?? '').replace(/[→≥≤≈ΩΔ✓⚠ ]/g, c => CARTE[c] ?? '?').replace(/[^\x20-\x7E\xA0-\xFF–—‘’“”…€•\n]/g, '?');
}
const NOM_FICHIER = (s: string) => nettoyer(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._ -]/g, '').trim().replace(/\s+/g, '-') || 'chantier';
export const nomFichierDossier = (titre: string) => `Dossier-electrique-${NOM_FICHIER(titre)}.pdf`;

const PAGE_W = 297, PAGE_H = 210, M = 10;
const BLEU: [number, number, number] = [23, 46, 76];

export function genererPdf(d: DossierPdf): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const tableau = (head: string[], body: unknown[][], startY: number, opts: Record<string, unknown> = {}) => {
    autoTable(doc, {
      head: [head.map(nettoyer)], body: body.map(r => r.map(nettoyer)), startY,
      margin: { left: M, right: M, top: M, bottom: 14 }, theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.6, lineColor: [148, 163, 184], lineWidth: 0.2, textColor: [23, 32, 51], overflow: 'linebreak' },
      headStyles: { fillColor: [226, 232, 240], textColor: [23, 32, 51], fontStyle: 'bold' }, ...opts,
    });
    return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  };
  const titre = (t: string, y: number, taille = 13) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(taille); doc.setTextColor(23, 32, 51); doc.text(nettoyer(t), M, y); };
  const texte = (t: string, y: number, taille = 8.5, gras = false) => { doc.setFont('helvetica', gras ? 'bold' : 'normal'); doc.setFontSize(taille); doc.setTextColor(71, 85, 105); doc.text(doc.splitTextToSize(nettoyer(t), PAGE_W - 2 * M), M, y); };
  const sousTitreY = (y: number) => (y > PAGE_H - 40 ? (doc.addPage(), M + 4) : y);

  // 1. Page de garde
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(100, 116, 139);
  doc.text('DOSSIER DE L’INSTALLATION ÉLECTRIQUE', M, 24);
  titre(d.titre, 36, 24);
  tableau(['Rubrique', 'Valeur'], [
    ['Adresse de l’installation', d.adresse || 'à compléter'], ['Maitre d’ouvrage / client', d.client || 'à compléter'],
    ['Nature de l’installation', d.nature], ['Alimentation', d.alimentation || 'à compléter'],
    ['Installateur', d.installateur || 'à compléter'], ['Date d’edition', d.date],
    ['Coffrets', d.coffrets.length ? d.coffrets.map(c => c.nom).join(', ') : 'aucun'],
  ], 46, { tableWidth: 190, columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } } });
  doc.setDrawColor(245, 158, 11); doc.setLineWidth(0.7); doc.roundedRect(M, 120, 190, 34, 2, 2);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(23, 32, 51);
  doc.text('Document de travail - non validé pour contrôle.', M + 4, 128);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(51, 65, 85);
  doc.text(doc.splitTextToSize(nettoyer('Ce dossier est généré à partir des données encodées dans ElecPlan. Les contrôles RGIE sont indicatifs (sources secondaires, à confirmer au Livre 1 RGIE) et ne remplacent ni la verification de l’installateur, ni la visite de l’organisme agree. Les symboles sont a valider.'), 182), M + 4, 135);

  for (const c of d.coffrets) {
    // 2. Protections et circuits
    doc.addPage();
    titre(`Coffret « ${c.nom} » - protections et circuits`, M + 6);
    texte(`${c.emplacement ? `Emplacement : ${c.emplacement} - ` : ''}Alimentation : ${c.alimentation || 'non renseignée'}`, M + 12);
    titre('Différentiels', M + 21, 10.5);
    let y = c.differentiels.length
      ? tableau(['Nom', 'Caractéristiques', 'Amont', 'Circuits'], c.differentiels.map(x => [x.nom, x.caracteristiques, x.amont, x.nbCircuits]), M + 24)
      : M + 24;
    if (!c.differentiels.length) texte('Aucun différentiel encodé.', y);
    y = sousTitreY(y + 9); titre('Circuits', y, 10.5);
    tableau(['Rep.', 'Circuit', 'Type', 'Protection', 'Câble', 'Différentiel', 'Contenu', 'Socles'],
      c.circuits.map(x => [x.repere, x.nom, x.type, x.protection, x.cable, x.differentiel, x.contenu, x.socles]), y + 3,
      { columnStyles: { 0: { fontStyle: 'bold', cellWidth: 12 }, 7: { cellWidth: 14 } } });

    // 3. Schéma unifilaire : une planche par page
    c.schemas.forEach((img, i) => {
      doc.addPage();
      const dispoW = PAGE_W - 2 * M, dispoH = PAGE_H - 2 * M - 8;
      const k = Math.min(dispoW / img.w, dispoH / img.h);
      const w = img.w * k, h = img.h * k;
      doc.addImage(img.data, 'JPEG', M + (dispoW - w) / 2, M, w, h, undefined, 'FAST');
      texte(`Schéma unifilaire - ${c.nom} - planche ${i + 1}/${c.schemas.length} (non validé pour contrôle)`, PAGE_H - 16, 7.5);
    });

    // 4. Points et contrôles
    doc.addPage();
    titre(`Coffret « ${c.nom} » - points et contrôles`, M + 6);
    titre('Liste des points', M + 15, 10.5);
    y = c.points.length ? tableau(['Réf.', 'Circuit', 'Type', 'Pièce', 'Nom'], c.points.map(p => [p.ref, p.circuit, p.type, p.piece, p.nom]), M + 18, { columnStyles: { 0: { fontStyle: 'bold', cellWidth: 16 } } }) : M + 18;
    if (!c.points.length) texte('Aucun point encodé.', y);
    y = sousTitreY(y + 9);
    titre(`Contrôles RGIE indicatifs - ${c.resume.ok} OK, ${c.resume.alerte} alerte(s), ${c.resume.incomplet} incomplet(s), ${c.resume.manuel} à vérifier`, y, 10.5);
    texte('Sources secondaires (livre blanc Vinçotte, extrait publié par Volta) : à confirmer au Livre 1 RGIE (éd. 2026). Aide à la vérification, pas une certification.', y + 5, 7.5);
    tableau(['État', 'Règle', 'Détail', 'Référence'], c.regles.map(r => [r.etat, r.titre, r.detail, r.reference]), y + 8, {
      columnStyles: { 0: { cellWidth: 20, fontStyle: 'bold' } },
      didParseCell: (h: { section: string; column: { index: number }; cell: { raw: unknown; styles: { textColor: unknown } } }) => { if (h.section === 'body' && h.column.index === 0 && h.cell.raw === 'ALERTE') h.cell.styles.textColor = [185, 28, 28]; },
    });
    if (c.avertissements.length) {
      y = sousTitreY((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9);
      titre('Donnees à compléter', y, 10.5);
      texte(c.avertissements.map(w => `- ${w}`).join('\n'), y + 5);
    }
  }

  // Pied de page sur toutes les pages
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(100, 116, 139);
    doc.text(nettoyer(`${d.titre} - ElecPlan PRO - document de travail non validé pour contrôle`), M, PAGE_H - 6);
    doc.text(`Page ${i}/${n}`, PAGE_W - M, PAGE_H - 6, { align: 'right' });
  }
  doc.setProperties({ title: nettoyer(`Dossier électrique - ${d.titre}`), creator: 'ElecPlan PRO' });
  void BLEU;
  return doc;
}

// ---- Navigateur : planche SVG -> image JPEG (SVG chargé comme image, sans dépendance) ----
export async function rasteriser(svg: SVGSVGElement): Promise<ImagePdf> {
  const vb = svg.viewBox.baseVal;
  const w = vb.width || svg.clientWidth, h = vb.height || svg.clientHeight;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w)); clone.setAttribute('height', String(h));
  clone.style.minWidth = '0'; clone.style.width = `${w}px`; clone.style.height = `${h}px`; clone.style.background = '#fff';
  const xml = new XMLSerializer().serializeToString(clone);
  const img = new Image();
  await new Promise<void>((ok, ko) => { img.onload = () => ok(); img.onerror = () => ko(new Error('Schéma illisible pour le PDF.')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); });
  const echelle = Math.min(2.5, Math.sqrt(12e6 / (w * h)));
  const cv = document.createElement('canvas'); cv.width = Math.round(w * echelle); cv.height = Math.round(h * echelle);
  const cx = cv.getContext('2d'); if (!cx) throw new Error('Canvas indisponible.');
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
  return { data: cv.toDataURL('image/jpeg', 0.92), w, h };
}

// Enregistre le PDF : feuille de partage sur téléphone si disponible, sinon téléchargement.
export async function livrerPdf(doc: jsPDF, nom: string): Promise<void> {
  const blob = doc.output('blob');
  const fichier = new File([blob], nom, { type: 'application/pdf' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [fichier] }) && typeof nav.share === 'function') {
    try { await nav.share({ files: [fichier], title: nom }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  doc.save(nom);
}
