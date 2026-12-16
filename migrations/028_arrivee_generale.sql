-- Distingue « amont non renseigné » (parent_id null, arrivee_generale false) de « arrivée générale » (arrivee_generale true).
-- Aucune donnée existante n'est modifiée : un différentiel d'origine déjà saisi apparaît « amont non renseigné »
-- jusqu'à ce que vous le déclariez arrivée générale (Coffrets > Modifier > Différentiel amont).
alter table public.differentiels
  add column if not exists arrivee_generale boolean not null default false;
