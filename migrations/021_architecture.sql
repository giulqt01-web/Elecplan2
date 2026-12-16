-- Vérifier les politiques RLS existantes sur plans avant déploiement.
alter table public.plans add column if not exists architecture jsonb;
alter table public.plans alter column image_path drop not null;
