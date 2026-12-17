-- Modification d'un brouillon de facture (jamais d'une facture émise).
BEGIN;
CREATE POLICY factures_update_brouillon ON public.factures FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) AND statut = 'Brouillon')
  WITH CHECK (user_id = (select auth.uid()) AND statut = 'Brouillon' AND numero IS NULL);

CREATE OR REPLACE FUNCTION public.modifier_facture_brouillon(p_facture_id uuid, p_form jsonb, p_lignes jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $$
DECLARE v_n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Utilisateur non connecté'; END IF;
  IF jsonb_typeof(p_lignes) <> 'array' OR jsonb_array_length(p_lignes) = 0 THEN RAISE EXCEPTION 'La facture doit contenir au moins une ligne'; END IF;
  IF btrim(coalesce(p_form->>'titre','')) = '' THEN RAISE EXCEPTION 'Le titre est obligatoire'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_lignes) x WHERE btrim(coalesce(x->>'designation','')) = '') THEN RAISE EXCEPTION 'Chaque ligne doit avoir une désignation'; END IF;
  UPDATE public.factures
     SET titre = btrim(p_form->>'titre'),
         date_facture = (p_form->>'date_facture')::date,
         date_echeance = (p_form->>'date_echeance')::date,
         remise = (p_form->>'remise')::numeric
   WHERE id = p_facture_id AND user_id = auth.uid() AND statut = 'Brouillon';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n = 0 THEN RAISE EXCEPTION 'Brouillon introuvable ou déjà émis'; END IF;
  DELETE FROM public.factures_lignes WHERE facture_id = p_facture_id;
  INSERT INTO public.factures_lignes (facture_id, designation, categorie, unite, quantite, prix_unitaire, tva, position)
  SELECT p_facture_id, btrim(x->>'designation'), coalesce(nullif(x->>'categorie',''),'Matériel'), coalesce(nullif(x->>'unite',''),'pièce'),
         (x->>'quantite')::numeric, (x->>'prix_unitaire')::numeric, (x->>'tva')::numeric, (ord - 1)::integer
    FROM jsonb_array_elements(p_lignes) WITH ORDINALITY AS t(x, ord);
END $$;
REVOKE ALL ON FUNCTION public.modifier_facture_brouillon(uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.modifier_facture_brouillon(uuid, jsonb, jsonb) TO authenticated;
COMMIT;
