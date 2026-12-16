-- À exécuter après vérification des types de plans.id et chantiers.id (UUID supposés).
create table if not exists public.equipements_techniques (
 id uuid primary key default gen_random_uuid(),
 plan_id uuid not null references public.plans(id) on delete cascade,
 couche text not null check (couche in ('electricite','reseau','camera','alarme','domotique','acces')),
 type text not null check (length(type) between 1 and 100),
 x numeric not null check (x between 0 and 100),
 y numeric not null check (y between 0 and 100),
 etat text not null default 'prevu' check (etat in ('prevu','execute')),
 repere bigint generated always as identity
);
alter table public.equipements_techniques enable row level security;
create policy "proprietaire plan technique" on public.equipements_techniques for all to authenticated using (exists(select 1 from public.plans p join public.chantiers c on c.id=p.chantier_id where p.id=plan_id and c.user_id=auth.uid())) with check (exists(select 1 from public.plans p join public.chantiers c on c.id=p.chantier_id where p.id=plan_id and c.user_id=auth.uid()));
create index if not exists equipements_techniques_plan on public.equipements_techniques(plan_id);
