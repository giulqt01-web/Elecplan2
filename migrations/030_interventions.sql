-- Planning : interventions planifiées (chantier, dépannage, rendez-vous), propres à chaque utilisateur.
BEGIN;
CREATE TABLE public.interventions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  chantier_id uuid REFERENCES public.chantiers(id) ON DELETE SET NULL,
  titre text NOT NULL CHECK (length(btrim(titre)) > 0),
  debut timestamptz NOT NULL,
  fin timestamptz NOT NULL,
  notes text,
  termine boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (fin > debut)
);
CREATE INDEX interventions_user_debut_idx ON public.interventions (user_id, debut);
ALTER TABLE public.interventions ENABLE ROW LEVEL SECURITY;
CREATE POLICY ep_interventions_select ON public.interventions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY ep_interventions_insert ON public.interventions FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND (chantier_id IS NULL OR EXISTS (SELECT 1 FROM public.chantiers c WHERE c.id = chantier_id AND c.user_id = (select auth.uid()))));
CREATE POLICY ep_interventions_update ON public.interventions FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()) AND (chantier_id IS NULL OR EXISTS (SELECT 1 FROM public.chantiers c WHERE c.id = chantier_id AND c.user_id = (select auth.uid()))));
CREATE POLICY ep_interventions_delete ON public.interventions FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
COMMIT;

-- Droits d’accès (sans eux, "permission denied" malgré les règles RLS)
REVOKE ALL ON public.interventions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.interventions TO authenticated;
