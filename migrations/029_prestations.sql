-- Prestations types : lignes de devis réutilisables, propres à chaque utilisateur (aucun prix pré-rempli).
BEGIN;
CREATE TABLE public.prestations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  designation text NOT NULL CHECK (length(btrim(designation)) > 0),
  categorie text NOT NULL DEFAULT 'Matériel',
  unite text NOT NULL DEFAULT 'pièce',
  prix_achat numeric CHECK (prix_achat IS NULL OR prix_achat >= 0),
  prix_unitaire numeric NOT NULL DEFAULT 0 CHECK (prix_unitaire >= 0),
  tva numeric NOT NULL DEFAULT 21 CHECK (tva >= 0 AND tva <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, designation)
);
ALTER TABLE public.prestations ENABLE ROW LEVEL SECURITY;
CREATE POLICY prestations_select ON public.prestations FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY prestations_insert ON public.prestations FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY prestations_update ON public.prestations FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY prestations_delete ON public.prestations FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
COMMIT;

-- Droits d’accès
REVOKE ALL ON public.prestations FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prestations TO authenticated;
