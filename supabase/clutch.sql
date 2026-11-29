-- Combat « line-up » (novembre 2026) : un deck = 5 joueurs (le line-up) + 10 cartes pour le Mercato.
-- Les joueurs sont marqués dans le catalogue ; un même joueur une seule fois par deck.
alter table public.cartes add column if not exists joueur boolean not null default false;
update public.cartes set joueur = (id = any(array[33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 149, 153, 154, 155, 156, 157, 161, 163, 165, 174, 175, 176, 177, 178, 179, 180, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226]::int[]));

create or replace function public._deck_erreur(u uuid, cartes int[]) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when cardinality(cartes) <> 15 then 'Un deck contient 5 joueurs et 10 autres cartes.'
    when exists (select 1 from unnest(cartes) x where not exists (select 1 from public.cartes c where c.id = x)) then 'Carte inconnue.'
    when (select count(*) from unnest(cartes) x join public.cartes c on c.id = x where c.joueur) <> 5 then 'Il faut exactement 5 joueurs dans le line-up.'
    when exists (select 1 from unnest(cartes) x join public.cartes c on c.id = x where c.joueur group by split_part(c.nom, ' — ', 1) having count(*) > 1)
      then 'Un même joueur ne peut pas être deux fois dans le line-up.'
    when exists (select 1 from (select x, count(*) n from unnest(cartes) x group by x) w join public.cartes c on c.id = w.x
                 where w.n > case when c.joueur or c.rarete in ('legend', 'secret', 'goat') then 1 else 2 end)
      then 'Un même joueur une seule fois, une seule copie des légendaires, secrètes ou GOAT, et 2 copies maximum des autres.'
    when not public._possede(u, cartes) then 'Tu ne possèdes pas assez d''exemplaires de certaines cartes.'
  end
$$;

-- nouveaux decks de départ (5 joueurs + 10 cartes) ; tout le monde peut en choisir un nouveau
insert into public.reglages (cle, valeur) values ('decks_depart', '{"FPS": [39, 40, 42, 46, 43, 21, 21, 25, 13, 188, 189, 189, 181, 181, 182], "MOBA": [33, 34, 36, 37, 38, 15, 15, 31, 5, 191, 191, 181, 181, 182, 18], "SPORT": [205, 206, 207, 208, 209, 20, 20, 202, 195, 195, 196, 196, 197, 184, 181], "COMBAT": [213, 214, 215, 216, 217, 193, 193, 194, 194, 200, 200, 55, 66, 83, 181], "RTS": [223, 224, 110, 111, 226, 192, 192, 198, 198, 199, 59, 54, 2, 87, 181]}')
on conflict (cle) do update set valeur = excluded.valeur;
update public.profils set depart = false where depart;

-- les matchs en cours avec l'ancien moteur ne peuvent pas continuer : on les clôt sans points
update public.pvp_matchs set fini = true, resultat = 0, points = 0, maj_le = now() where not fini;
update public.pvp_duels set fini = true where not fini;
delete from public.pvp_file;
