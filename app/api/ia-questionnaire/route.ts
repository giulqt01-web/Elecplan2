import { createClient } from '@supabase/supabase-js';
import { INSTRUCTIONS_IA, SCHEMA_IA, validerReponseIA } from '@/lib/ia-questionnaire';

// Remplit le questionnaire du générateur à partir d'une description et/ou d'une image de plan.
// L'IA ne produit que des pièces, des nombres et des noms d'appareils : tout est validé ici, puis relu par l'utilisateur.
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return Response.json({ error: 'Connexion requise' }, { status: 401 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return Response.json({ error: 'Session invalide' }, { status: 401 });
  if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) return Response.json({ error: 'IA non configurée sur le serveur (OPENAI_API_KEY et OPENAI_MODEL).' }, { status: 503 });
  let body: { description?: unknown; image?: unknown; consent?: unknown };
  try { const raw = await req.text(); if (raw.length > 6000000) return Response.json({ error: 'Fichier trop volumineux' }, { status: 413 }); body = JSON.parse(raw); }
  catch { return Response.json({ error: 'Requête invalide' }, { status: 400 }); }
  const { description, image, consent } = body ?? {};
  const aImage = typeof image === 'string' && image.length > 0;
  if (consent !== true) return Response.json({ error: 'Consentement requis avant l’envoi à l’IA.' }, { status: 400 });
  if (typeof description !== 'string' || description.length > 4000 || (!description.trim() && !aImage)) return Response.json({ error: 'Décrivez l’installation ou joignez un plan.' }, { status: 400 });
  if (aImage && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image as string) || (image as string).length > 5500000)) return Response.json({ error: 'Image invalide (PNG, JPEG ou WebP, 4 Mo maximum).' }, { status: 400 });
  const content: object[] = [{ type: 'input_text', text: description.trim() || 'Voir le plan joint.' }];
  if (aImage) content.push({ type: 'input_image', image_url: image });
  try {
    const res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL, store: false, max_output_tokens: 2500, instructions: INSTRUCTIONS_IA, input: [{ role: 'user', content }],
        text: { format: { type: 'json_schema', name: 'questionnaire_installation', strict: true, schema: SCHEMA_IA } } }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) return Response.json({ error: 'Service IA indisponible' }, { status: 502 });
    const result = await res.json();
    const texte = (result.output ?? []).flatMap((o: { content?: { type: string; text?: string }[] }) => o.content ?? []).filter((c: { type: string }) => c.type === 'output_text').map((c: { text?: string }) => c.text).join('');
    let brut: unknown; try { brut = JSON.parse(texte); } catch { return Response.json({ error: 'Réponse IA illisible, réessayez.' }, { status: 502 }); }
    const ok = validerReponseIA(brut);
    if (!ok.pieces.length) return Response.json({ error: 'L’IA n’a trouvé aucune pièce exploitable. Précisez la description.' }, { status: 422 });
    return Response.json(ok);
  } catch { return Response.json({ error: 'Service IA inaccessible' }, { status: 502 }); }
}
