-- Deck de départ : un nouveau joueur choisit une famille et reçoit 20 cartes (surtout des Communes)
-- formant un deck jouable, une seule fois par compte.
alter table public.profils add column if not exists depart boolean not null default false;

insert into public.reglages (cle, valeur) values ('decks_depart', '{"FPS": [3, 3, 6, 6, 12, 12, 13, 13, 21, 25, 25, 26, 30, 40, 40, 41, 41, 44, 46, 47], "MOBA": [4, 4, 5, 5, 9, 9, 11, 15, 31, 33, 33, 34, 34, 35, 36, 37, 38, 45, 47, 191], "SPORT": [20, 47, 195, 195, 196, 197, 203, 203, 204, 204, 205, 205, 206, 206, 207, 207, 208, 208, 209, 209], "COMBAT": [1, 47, 181, 193, 194, 200, 200, 213, 213, 214, 214, 215, 215, 216, 217, 217, 218, 218, 219, 219], "RTS": [1, 1, 2, 2, 4, 11, 47, 47, 87, 181, 181, 192, 192, 198, 198, 199, 223, 223, 224, 224]}')
on conflict (cle) do update set valeur = excluded.valeur;

create or replace function public.choisir_depart(p_famille text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare u uuid := public._moi(); c int[]; nid bigint;
  noms jsonb := '{"FPS": "Départ FPS", "MOBA": "Départ MOBA", "RTS": "Départ RTS", "COMBAT": "Départ Combat", "SPORT": "Départ Rocket League"}';
begin
  perform 1 from public.profils where id = u for update;
  if (select depart from public.profils where id = u) then raise exception 'Tu as déjà reçu ton deck de départ.'; end if;
  select array_agg(x::int) into c from jsonb_array_elements_text(public.reglage('decks_depart') -> p_famille) x;
  if c is null then raise exception 'Famille inconnue.'; end if;
  insert into public.collection (joueur, carte, nombre)
    select u, x, count(*) from unnest(c) x group by x
  on conflict (joueur, carte) do update set nombre = public.collection.nombre + excluded.nombre;
  update public.profils set depart = true where id = u;
  if (select count(*) from public.decks where joueur = u) < 10 then
    insert into public.decks (joueur, nom, cartes, pouvoir) values (u, noms ->> p_famille, c, p_famille) returning id into nid;
  end if;
  return nid;
end $$;
revoke all on function public.choisir_depart(text) from public, anon;
grant execute on function public.choisir_depart(text) to authenticated;

-- mon_pvp indique aussi si le deck de départ a déjà été reçu
create or replace function public.mon_pvp() returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.pvp_rangs where joueur = auth.uid() and saison = public.pvp_saison())
  select jsonb_build_object(
    'saison', public.pvp_saison(),
    'fin', (date_trunc('month', now() at time zone 'Europe/Paris') + interval '1 month') at time zone 'Europe/Paris',
    'points', coalesce((select points from r), 0), 'rang', public.pvp_rang(coalesce((select points from r), 0)),
    'victoires', coalesce((select victoires from r), 0), 'defaites', coalesce((select defaites from r), 0), 'nuls', coalesce((select nuls from r), 0),
    'serie', coalesce((select serie from r), 0),
    'position', (select count(*) + 1 from public.pvp_rangs x where x.saison = public.pvp_saison() and x.points > coalesce((select points from r), 0)),
    'en_cours', (select id from public.pvp_matchs where joueur = auth.uid() and not fini order by cree_le desc limit 1),
    'depart', coalesce((select depart from public.profils where id = auth.uid()), false),
    'a_recuperer', (select coalesce(jsonb_agg(jsonb_build_object('saison', saison, 'points', points, 'rang', public.pvp_rang(meilleur))), '[]'::jsonb)
                    from public.pvp_rangs where joueur = auth.uid() and saison < public.pvp_saison() and not recompense and victoires + defaites + nuls > 0))
$$;
