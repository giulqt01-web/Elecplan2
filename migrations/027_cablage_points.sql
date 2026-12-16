-- Étape 1 : chaînage réel des points (fin des pointillés "inventaire").
-- À exécuter après vérification du type de points_electriques.id (UUID supposé).
-- alimente_par = point précédent dans le câblage ; NULL = alimenté directement par la protection du circuit.
alter table public.points_electriques
  add column if not exists alimente_par uuid references public.points_electriques(id) on delete set null;
create index if not exists points_electriques_alimente_par on public.points_electriques(alimente_par);
-- Les points existants restent à NULL : le schéma continue d'afficher l'inventaire en pointillés
-- tant qu'aucun chaînage n'est déclaré (voir lib/installation-model.ts).
