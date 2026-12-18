import { supabase } from '@/lib/supabase';

// PDF d'une facture ou d'une note de crédit. Facture émise : on utilise les données figées à l'émission (vendeur et client), jamais les données actuelles.
type Row = Record<string, unknown>;
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const navy: [number, number, number] = [19, 34, 56];
const yellow: [number, number, number] = [250, 204, 21];

export async function genererFacturePdf(factureId: string): Promise<{ blob: Blob; nom: string }> {
  const fr = await supabase.from('factures').select('*').eq('id', factureId).single();
  if (fr.error) throw fr.error;
  const f = fr.data as Row;
  const credit = f.type_facture === 'Crédit';
  const emise = f.statut === 'Émise';
  const [li, cl, st, ch, orig] = await Promise.all([
    supabase.from('factures_lignes').select('designation,unite,quantite,prix_unitaire,tva').eq('facture_id', factureId).order('position'),
    emise && f.donnees_client ? Promise.resolve({ data: f.donnees_client as Row, error: null }) : supabase.from('clients').select('*').eq('id', f.client_id as string).single(),
    emise && f.donnees_entreprise ? Promise.resolve({ data: f.donnees_entreprise as Row, error: null }) : supabase.from('parametres_entreprise').select('donnees').maybeSingle().then(r => ({ data: (r.data?.donnees ?? null) as Row | null, error: r.error })),
    f.chantier_id ? supabase.from('chantiers').select('nom,adresse').eq('id', f.chantier_id as string).single() : Promise.resolve({ data: null, error: null }),
    f.facture_origine_id ? supabase.from('factures').select('numero,annee').eq('id', f.facture_origine_id as string).single() : Promise.resolve({ data: null, error: null }),
  ]);
  for (const r of [li, cl, st, ch]) if (r.error) throw r.error;
  const s = (st.data || {}) as Row, c = (cl.data || {}) as Row;
  const ls = (li.data || []) as { designation: string; unite: string; quantite: number; prix_unitaire: number; tva: number }[];
  if (!ls.length) throw new Error('Ce document ne contient aucune ligne.');
  if (!(s.nom_commercial || s.nom)) throw new Error('Renseignez les paramètres de votre entreprise.');

  const k = credit ? -1 : 1;
  const prefixe = credit ? 'NC' : 'FAC';
  const numero = f.numero == null ? (credit ? 'Note de crédit (brouillon)' : 'Facture (brouillon)') : `${prefixe}-${f.annee}-${String(f.numero).padStart(4, '0')}`;
  const { jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');
  const pdf = new jsPDF();
  let y = 18;
  const clean = (v: unknown) => String(v ?? '').replace(/[\u202f\u00a0]/g, ' ');
  const eur = (v: number) => clean(v.toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' }));
  const date = (v: unknown) => String(v ?? '').split('-').reverse().join('/');
  const block = (values: unknown[], x: number, top: number, width: number) => { let pos = top; for (const value of values) { if (!value) continue; for (const line of pdf.splitTextToSize(clean(value), width) as string[]) { if (pos > 270) { pdf.addPage(); pos = 18; } pdf.text(line, x, pos); pos += 5; } } return pos; };
  const ensure = (h: number) => { if (y + h > 275) { pdf.addPage(); y = 18; } };

  pdf.setTextColor(...navy); pdf.setFontSize(credit ? 18 : 22); pdf.setFont('helvetica', 'bold');
  pdf.text(credit ? 'NOTE DE CRÉDIT' : 'FACTURE', 195, 20, { align: 'right' });
  pdf.setFontSize(11); pdf.text(numero, 195, 27, { align: 'right' });
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10);
  pdf.text('Date : ' + date(f.date_facture), 195, 34, { align: 'right' });
  if (!credit) pdf.text('Échéance : ' + date(f.date_echeance), 195, 40, { align: 'right' });
  const logo = s.logo as string | undefined;
  if (logo) { const p = pdf.getImageProperties(logo); const sc = Math.min(62 / p.width, 32 / p.height); const lh = p.height * sc; pdf.addImage(logo, p.fileType, 15, y, p.width * sc, lh); y += lh + 10; }
  else { pdf.setFontSize(16); pdf.setFont('helvetica', 'bold'); y = block([s.nom_commercial || s.nom], 15, y, 105) + 2; }
  pdf.setFontSize(10); pdf.setFont('helvetica', 'normal');
  y = block([logo ? s.nom : (s.nom_commercial ? s.nom : ''), s.adresse, [s.code_postal, s.ville, s.pays].filter(Boolean).join(' '), s.bce ? 'BCE : ' + s.bce : '', s.tva ? 'TVA : ' + s.tva : '', s.telephone, s.email, s.site], 15, y, 110);
  y = Math.max(y, 48) + 3;
  ensure(35); pdf.setFillColor(...yellow); pdf.rect(15, y, 180, 1.5, 'F'); y += 9;
  pdf.setFont('helvetica', 'bold'); pdf.text('CLIENT', 15, y); pdf.text('CHANTIER', 110, y); pdf.setFont('helvetica', 'normal'); y += 6;
  const left = block([c.entreprise, [c.nom, c.prenom].filter(Boolean).join(' '), c.adresse, [c.code_postal, c.ville, c.pays].filter(Boolean).join(' '), c.email, c.numero_tva ? 'TVA : ' + c.numero_tva : ''], 15, y, 85);
  const sd = ch.data as { nom?: string; adresse?: string } | null;
  const right = block([sd?.nom, sd?.adresse], 110, y, 85);
  y = Math.max(left, right) + 7; ensure(20);
  pdf.setFontSize(14); pdf.setFont('helvetica', 'bold'); y = block([f.titre], 15, y, 180) + 1;
  pdf.setFontSize(10); pdf.setFont('helvetica', 'normal');
  if (credit && orig.data) { const o = orig.data as { numero: number | null; annee: number | null }; if (o.numero != null) { y = block([`Cette note de crédit annule la facture FAC-${o.annee}-${String(o.numero).padStart(4, '0')}.`], 15, y, 180); } }
  y += 3;

  const factor = 1 - Number(f.remise || 0) / 100;
  const ht = round(ls.reduce((a, l) => a + round(l.quantite * l.prix_unitaire), 0));
  const net = round(ht * factor);
  const groups = new Map<number, number>();
  for (const l of ls) { const r = Number(l.tva); groups.set(r, round((groups.get(r) || 0) + round(round(l.quantite * l.prix_unitaire) * factor * r / 100))); }
  const tax = round([...groups.values()].reduce((a, b) => a + b, 0));
  const ttc = round(net + tax);
  autoTable(pdf, { startY: y, margin: { left: 15, right: 15, top: 18, bottom: 22 }, head: [['Désignation', 'Qté', 'Unité', 'P.U. HT', 'TVA', 'Total HT']],
    body: ls.map(l => [clean(l.designation), String(l.quantite), clean(l.unite), eur(k * l.prix_unitaire), l.tva + ' %', eur(k * round(l.quantite * l.prix_unitaire))]),
    headStyles: { fillColor: navy, textColor: 255 }, styles: { fontSize: 9, cellPadding: 3 }, columnStyles: { 1: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } });
  y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  ensure(55 + groups.size * 6);
  const amount = (label: string, value: number) => { pdf.text(label, 112, y); pdf.text(eur(k * value), 195, y, { align: 'right' }); y += 6; };
  amount('Total HT', ht);
  if (Number(f.remise)) { amount('Remise (' + f.remise + ' %)', round(ht - net)); amount('HT après remise', net); }
  for (const [rate, v] of groups) amount('TVA ' + rate + ' %', v);
  pdf.setFillColor(...navy); pdf.rect(108, y - 4, 87, 10, 'F'); pdf.setTextColor(...yellow); pdf.setFont('helvetica', 'bold');
  amount('TOTAL TTC', ttc); y += 5; pdf.setTextColor(...navy); pdf.setFont('helvetica', 'normal');
  const section = (label: string, value: unknown) => { if (!value) return; ensure(15); pdf.setFont('helvetica', 'bold'); pdf.text(label, 15, y); y += 6; pdf.setFont('helvetica', 'normal'); y = block([value], 15, y, 180) + 5; };
  y += 4;
  section('Remarques', f.notes);
  if (!credit) section('Paiement', [`À payer avant le ${date(f.date_echeance)}`, s.iban ? 'IBAN : ' + s.iban : '', s.bic ? 'BIC : ' + s.bic : '', f.numero != null ? 'Communication : ' + numero : ''].filter(Boolean).join('\n'));
  section('Conditions générales de vente', s.conditions);
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { pdf.setPage(i); pdf.setFontSize(9); pdf.setTextColor(100); pdf.text(numero + '  |  ' + i + ' / ' + pages, 195, 287, { align: 'right' }); if (!emise) pdf.text('BROUILLON — sans valeur', 15, 287); }
  return { blob: pdf.output('blob'), nom: numero.replace(/[^\w-]+/g, '-') + '.pdf' };
}
