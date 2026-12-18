-- Modèles d'installation personnels (pièces + appareils dédiés) pour remplir le générateur en un appui.
CREATE TABLE public.modeles_installation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  nom text NOT NULL CHECK (length(btrim(nom)) > 0),
  pieces jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(pieces) = 'array'),
  dedies jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(dedies) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, nom)
);
ALTER TABLE public.modeles_installation ENABLE ROW LEVEL SECURITY;
CREATE POLICY modeles_select ON public.modeles_installation FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY modeles_insert ON public.modeles_installation FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY modeles_update ON public.modeles_installation FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY modeles_delete ON public.modeles_installation FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
REVOKE ALL ON public.modeles_installation FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.modeles_installation TO authenticated;
