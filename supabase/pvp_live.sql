-- =====================================================================
-- Matchs en direct entre deux joueurs : file d'attente, duels, défis entre amis
-- Tout passe par la fonction serveur « pvp » (rôle service) ; les joueurs n'ont pas d'accès direct.
-- =====================================================================
create table if not exists public.pvp_duels (
  id       uuid primary key,
  j0       uuid not null references public.profils (id) on delete cascade,
  j1       uuid not null references public.profils (id) on delete cascade,
  m0       uuid, m1 uuid,                       -- ligne pvp_matchs de chaque joueur
  classe   boolean not null default true,       -- false : défi entre amis (sans points)
  etat     jsonb not null,
  seq      int not null default 1,
  log      jsonb not null default '[]',         -- dernières actions (vues de chaque côté) pour l'animation
  limite   timestamptz not null,                -- fin du tour en cours
  afk      smallint[] not null default '{0,0}', -- tours passés automatiquement d'affilée
  fini     boolean not null default false,
  gagnant  smallint,                            -- 0 ou 1, null si nul
  fins     jsonb not null default '[null,null]',-- récompenses de chaque côté
  cree_le  timestamptz not null default now(),
  maj_le   timestamptz not null default now()
);
create index if not exists pvp_duels_j0 on public.pvp_duels (j0, fini);
create index if not exists pvp_duels_j1 on public.pvp_duels (j1, fini);

alter table public.pvp_matchs add column if not exists duel uuid references public.pvp_duels (id) on delete set null;
alter table public.pvp_matchs add column if not exists cote smallint;

create table if not exists public.pvp_file (
  joueur     uuid primary key references public.profils (id) on delete cascade,
  deck       int[] not null,
  pouvoir    text,
  points     int not null default 0,
  entree     timestamptz not null default now(),
  vu         timestamptz not null default now(),   -- dernier signe de vie (le navigateur interroge toutes les 2 s)
  duel       uuid,                                 -- réservé par un adversaire
  reserve_le timestamptz
);

create table if not exists public.pvp_defis (
  id       bigint generated always as identity primary key,
  de       uuid not null references public.profils (id) on delete cascade,
  a        uuid not null references public.profils (id) on delete cascade,
  deck     int[] not null,
  pouvoir  text,
  statut   text not null default 'attente' check (statut in ('attente', 'accepte', 'refuse', 'annule')),
  duel     uuid,
  cree_le  timestamptz not null default now()
);
create index if not exists pvp_defis_a on public.pvp_defis (a, statut, cree_le desc);

alter table public.pvp_duels enable row level security;
alter table public.pvp_file enable row level security;
alter table public.pvp_defis enable row level security;
grant select, insert, update, delete on public.pvp_duels, public.pvp_file, public.pvp_defis to service_role;
grant delete on public.pvp_matchs to service_role;

-- Associe le joueur u à l'adversaire en attente le plus proche en points (verrouillage sans attente)
create or replace function public._pvp_apparier(u uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi public.pvp_file; o public.pvp_file; nid uuid := gen_random_uuid();
begin
  select * into moi from public.pvp_file where joueur = u for update;
  if moi.joueur is null or moi.duel is not null then return null; end if;
  select * into o from public.pvp_file
   where joueur <> u and duel is null and vu > now() - interval '8 seconds'
   order by abs(points - moi.points), entree limit 1 for update skip locked;
  if o.joueur is null then return null; end if;
  update public.pvp_file set duel = nid, reserve_le = now() where joueur in (u, o.joueur);
  return jsonb_build_object('joueur', o.joueur, 'deck', to_jsonb(o.deck), 'pouvoir', o.pouvoir, 'duel', nid);
end $$;
revoke all on function public._pvp_apparier(uuid) from public, anon, authenticated;
grant execute on function public._pvp_apparier(uuid) to service_role;

-- Défis reçus (moins de 2 minutes) : lu par le site pour afficher l'invitation
create or replace function public.mes_defis() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'de', p.pseudo, 'avatar', p.avatar, 'cree_le', d.cree_le) order by d.cree_le desc), '[]'::jsonb)
  from public.pvp_defis d join public.profils p on p.id = d.de
  where d.a = auth.uid() and d.statut = 'attente' and d.cree_le > now() - interval '2 minutes'
$$;
revoke all on function public.mes_defis() from public, anon;
grant execute on function public.mes_defis() to authenticated;

-- Le compteur de notifications compte aussi les défis reçus
create or replace function public._mon_profil(u uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('avatar', p.avatar, 'vitrine', to_jsonb(p.vitrine), 'banniere', p.banniere,
                            'titre', p.titre, 'titres', to_jsonb(public._titres(u)),
                            'notifs', (select count(*) from public.amis where u in (a, b) and statut = 'attente' and demandeur <> u)
                                    + (select count(*) from public.echanges where pour = u and statut = 'attente')
                                    + (select count(*) from public.pvp_defis where a = u and statut = 'attente' and cree_le > now() - interval '2 minutes'))
  from public.profils p where p.id = u
$$;
alter table public.pvp_matchs add column if not exists entrainement boolean not null default false;

-- un seul match ouvert par joueur (évite les doubles clics qui créent plusieurs matchs)
create unique index if not exists pvp_matchs_un_ouvert on pvp_matchs(joueur) where not fini;
