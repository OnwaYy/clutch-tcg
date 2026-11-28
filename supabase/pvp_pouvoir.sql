-- Pouvoir héroïque choisi par deck (FPS, MOBA, RTS, COMBAT, SPORT, MULTI)
alter table public.decks add column if not exists pouvoir text check (pouvoir in ('FPS','MOBA','RTS','COMBAT','SPORT','MULTI'));

drop function if exists public.sauver_deck(bigint, text, int[]);
create or replace function public.sauver_deck(p_id bigint, p_nom text, p_cartes int[], p_pouvoir text default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare u uuid := public._moi(); e text; nid bigint;
begin
  p_nom := btrim(coalesce(p_nom, ''));
  if char_length(p_nom) not between 1 and 24 then raise exception 'Donne un nom à ton deck (24 caractères maximum).'; end if;
  if p_pouvoir is not null and p_pouvoir not in ('FPS','MOBA','RTS','COMBAT','SPORT','MULTI') then raise exception 'Pouvoir inconnu.'; end if;
  e := public._deck_erreur(u, p_cartes); if e is not null then raise exception '%', e; end if;
  if p_id is null then
    if (select count(*) from public.decks where joueur = u) >= 10 then raise exception '10 decks maximum.'; end if;
    insert into public.decks (joueur, nom, cartes, pouvoir) values (u, p_nom, p_cartes, p_pouvoir) returning id into nid;
  else
    update public.decks set nom = p_nom, cartes = p_cartes, pouvoir = p_pouvoir, maj_le = now() where id = p_id and joueur = u returning id into nid;
    if nid is null then raise exception 'Deck introuvable.'; end if;
  end if;
  return nid;
end $$;

create or replace function public.mes_decks() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nom', d.nom, 'cartes', to_jsonb(d.cartes), 'pouvoir', d.pouvoir, 'maj_le', d.maj_le,
         'valide', public._deck_erreur(auth.uid(), d.cartes) is null) order by d.maj_le desc), '[]'::jsonb)
  from public.decks d where d.joueur = auth.uid()
$$;

revoke all on function public.sauver_deck(bigint, text, int[], text) from public, anon;
grant execute on function public.sauver_deck(bigint, text, int[], text) to authenticated;
