-- Kits : ensembles de prestations (ex. « Salle de bain complète ») ajoutables en un appui au devis. Les lignes référencent les prestations par désignation.
CREATE TABLE public.kits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  nom text NOT NULL CHECK (length(btrim(nom)) > 0),
  lignes jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(lignes) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, nom)
);
ALTER TABLE public.kits ENABLE ROW LEVEL SECURITY;
CREATE POLICY kits_select ON public.kits FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY kits_insert ON public.kits FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY kits_update ON public.kits FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY kits_delete ON public.kits FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
REVOKE ALL ON public.kits FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kits TO authenticated;
