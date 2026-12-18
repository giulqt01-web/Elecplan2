-- Notes de crédit : annulent (en tout ou en partie) une facture émise. Série de numéros propre (NC-AAAA-0001), sans trou dans la série FAC.
BEGIN;
ALTER TABLE public.factures ADD COLUMN IF NOT EXISTS facture_origine_id uuid REFERENCES public.factures(id);
ALTER TABLE public.factures DROP CONSTRAINT IF EXISTS factures_type_facture_check;
ALTER TABLE public.factures ADD CONSTRAINT factures_type_facture_check CHECK (type_facture = ANY (ARRAY['Classique','Acompte','Solde','Crédit']));
ALTER TABLE public.factures DROP CONSTRAINT IF EXISTS factures_numero_unique;
CREATE UNIQUE INDEX IF NOT EXISTS factures_numero_serie_unique ON public.factures (user_id, annee, ((type_facture = 'Crédit')), numero);
CREATE UNIQUE INDEX IF NOT EXISTS factures_une_note_par_facture ON public.factures (facture_origine_id) WHERE type_facture = 'Crédit';

CREATE TABLE IF NOT EXISTS public.compteurs_notes_credit (
  user_id uuid NOT NULL, annee integer NOT NULL, dernier_numero bigint NOT NULL DEFAULT 0, PRIMARY KEY (user_id, annee));
ALTER TABLE public.compteurs_notes_credit ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.creer_note_credit(p_facture_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE f public.factures%ROWTYPE; v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Utilisateur non connecté'; END IF;
  SELECT * INTO f FROM public.factures WHERE id = p_facture_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Facture introuvable'; END IF;
  IF f.statut <> 'Émise' OR f.type_facture = 'Crédit' THEN RAISE EXCEPTION 'Seule une facture émise peut être créditée'; END IF;
  IF EXISTS (SELECT 1 FROM public.factures WHERE facture_origine_id = f.id AND type_facture = 'Crédit') THEN RAISE EXCEPTION 'Une note de crédit existe déjà pour cette facture'; END IF;
  INSERT INTO public.factures (user_id, client_id, chantier_id, devis_id, titre, type_facture, remise, notes, facture_origine_id, statut)
  VALUES (auth.uid(), f.client_id, f.chantier_id, NULL, 'Note de crédit – ' || f.titre, 'Crédit', f.remise,
          'Annule la facture FAC-' || f.annee::text || '-' || lpad(f.numero::text, GREATEST(4, length(f.numero::text)), '0'), f.id, 'Brouillon')
  RETURNING id INTO v_id;
  INSERT INTO public.factures_lignes (facture_id, designation, categorie, unite, quantite, prix_unitaire, tva, position)
  SELECT v_id, designation, categorie, unite, quantite, prix_unitaire, tva, position FROM public.factures_lignes WHERE facture_id = f.id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.creer_note_credit(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.creer_note_credit(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.emettre_facture(p_facture_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
    v_facture public.factures%ROWTYPE; v_annee integer; v_numero bigint; v_client jsonb; v_entreprise jsonb; v_date date; v_delai integer; v_credit boolean;
BEGIN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Utilisateur non connecté'; END IF;
    SELECT * INTO v_facture FROM public.factures WHERE id = p_facture_id AND user_id = auth.uid() FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Facture introuvable'; END IF;
    IF v_facture.statut <> 'Brouillon' THEN RAISE EXCEPTION 'Facture déjà émise'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.factures_lignes WHERE facture_id = p_facture_id) THEN RAISE EXCEPTION 'La facture est vide'; END IF;
    v_credit := v_facture.type_facture = 'Crédit';
    SELECT to_jsonb(c) - 'user_id' INTO v_client FROM public.clients c WHERE c.id = v_facture.client_id AND c.user_id = auth.uid();
    IF v_client IS NULL THEN RAISE EXCEPTION 'Client introuvable'; END IF;
    SELECT donnees INTO v_entreprise FROM public.parametres_entreprise WHERE user_id = auth.uid();
    IF v_entreprise IS NULL OR COALESCE(v_entreprise->>'nom','') = '' OR COALESCE(v_entreprise->>'adresse','') = '' OR COALESCE(v_entreprise->>'bce','') = ''
    THEN RAISE EXCEPTION 'Complétez les paramètres de votre entreprise'; END IF;
    v_date := (now() AT TIME ZONE 'Europe/Brussels')::date;
    v_annee := EXTRACT(YEAR FROM v_date)::integer;
    v_delai := COALESCE((v_entreprise->>'delai_paiement')::integer, 30);
    IF v_credit THEN
        INSERT INTO public.compteurs_notes_credit AS c (user_id, annee, dernier_numero) VALUES (auth.uid(), v_annee, 1)
        ON CONFLICT (user_id, annee) DO UPDATE SET dernier_numero = c.dernier_numero + 1 RETURNING dernier_numero INTO v_numero;
    ELSE
        INSERT INTO public.compteurs_factures AS c (user_id, annee, dernier_numero) VALUES (auth.uid(), v_annee, 1)
        ON CONFLICT (user_id, annee) DO UPDATE SET dernier_numero = c.dernier_numero + 1 RETURNING dernier_numero INTO v_numero;
    END IF;
    UPDATE public.factures SET numero = v_numero, annee = v_annee, statut = 'Émise', date_facture = v_date, date_echeance = v_date + v_delai,
        donnees_client = v_client, donnees_entreprise = v_entreprise WHERE id = p_facture_id;
    RETURN (CASE WHEN v_credit THEN 'NC-' ELSE 'FAC-' END) || v_annee::text || '-' || lpad(v_numero::text, GREATEST(4, length(v_numero::text)), '0');
END;
$$;
COMMIT;
