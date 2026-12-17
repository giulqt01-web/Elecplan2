import { createClient } from '@supabase/supabase-js';

// Envoie le devis (PDF joint) à l'adresse e-mail du client enregistrée en base.
// Le destinataire n'est JAMAIS lu dans la requête : seul le devis est désigné, et il doit appartenir à l'utilisateur connecté.
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return Response.json({ error: 'Connexion requise' }, { status: 401 });
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) return Response.json({ error: 'Envoi automatique non configuré (RESEND_API_KEY et RESEND_FROM).' }, { status: 503 });
  let body: { devisId?: unknown; pdf?: unknown };
  try { const raw = await req.text(); if (raw.length > 7000000) return Response.json({ error: 'PDF trop volumineux' }, { status: 413 }); body = JSON.parse(raw); }
  catch { return Response.json({ error: 'Requête invalide' }, { status: 400 }); }
  const { devisId, pdf } = body ?? {};
  if (typeof devisId !== 'string' || !/^[0-9a-f-]{36}$/i.test(devisId)) return Response.json({ error: 'Devis invalide' }, { status: 400 });
  if (typeof pdf !== 'string' || !pdf.startsWith('JVBERi') || !/^[A-Za-z0-9+/=]+$/.test(pdf) || pdf.length > 6500000) return Response.json({ error: 'PDF invalide' }, { status: 400 });

  // Lecture avec la session de l'utilisateur : les règles d'accès de la base s'appliquent.
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const u = await db.auth.getUser(token);
  if (u.error || !u.data.user) return Response.json({ error: 'Session invalide' }, { status: 401 });
  const d = await db.from('devis').select('id,numero,date_devis,titre,statut,client_id').eq('id', devisId).eq('user_id', u.data.user.id).maybeSingle();
  if (d.error || !d.data) return Response.json({ error: 'Devis introuvable' }, { status: 404 });
  const [c, p] = await Promise.all([
    db.from('clients').select('email,nom,prenom,entreprise').eq('id', d.data.client_id).maybeSingle(),
    db.from('parametres_entreprise').select('donnees').eq('user_id', u.data.user.id).maybeSingle(),
  ]);
  const email = String(c.data?.email || '').trim();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) return Response.json({ error: 'Ce client n’a pas d’adresse e-mail valide.' }, { status: 422 });
  const societe = String(p.data?.donnees?.nom_commercial || p.data?.donnees?.nom || '').replace(/[\r\n<>]/g, ' ').trim();
  const replyTo = String(p.data?.donnees?.email || '').trim();
  const numero = `${String(d.data.date_devis).slice(0, 4)}-${String(d.data.numero).padStart(3, '0')}`;
  const titre = String(d.data.titre || '').replace(/[\r\n]/g, ' ');
  const texte = `Bonjour,\n\nVeuillez trouver ci-joint le devis ${numero}${titre ? ` (${titre})` : ''}.\n\nN’hésitez pas à me contacter pour toute question.\n\nCordialement,\n${societe}`;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.RESEND_FROM, to: [email], ...(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(replyTo) ? { reply_to: replyTo } : {}), subject: `Devis ${numero}${titre ? ` - ${titre}` : ''}`, text: texte, attachments: [{ filename: `Devis-${numero}.pdf`, content: pdf }] }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return Response.json({ error: 'Le service d’envoi a refusé le message. Vérifiez le domaine d’envoi.' }, { status: 502 });
  } catch { return Response.json({ error: 'Service d’envoi inaccessible' }, { status: 502 }); }
  if (d.data.statut === 'Brouillon') await db.from('devis').update({ statut: 'Envoyé' }).eq('id', devisId).eq('user_id', u.data.user.id);
  return Response.json({ ok: true, to: email });
}
