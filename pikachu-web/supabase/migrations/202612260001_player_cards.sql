begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

-- Materialize a small cosmetic projection. Ranking reads never parse full saves.
create table public.player_card_looks (
  user_id uuid primary key references public.player_saves(user_id) on delete cascade,
  look jsonb not null,
  champion boolean not null
);
alter table public.player_card_looks enable row level security;
revoke all on public.player_card_looks from public,anon,authenticated;

create function public.card_look(data jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select jsonb_object_agg(slot,case when item=any(options)
    and (item=options[1] or jsonb_typeof(data->'owned'->(slot||'-'||item))='number')
    then item else options[1] end)
  from (values
    ('pet',array['cat','bear','bunny','panda','fox']),
    ('hat',array['bare','cap','sprout','beanie','magic','crown','chef','mushroom','witch','bloom']),
    ('shirt',array['mint','sailor','star','sport','suit','apron','armor','mage','aloha']),
    ('pants',array['jeans','sand','stripe','cargo','skirt','guard']),
    ('shoes',array['cloud','cherry','sun','boots','ballet','jet']),
    ('charm',array['none','glasses','scarf','wings','bow','bag','monocle','rocket'])
  ) catalog(slot,options)
  cross join lateral (select case when data->'gear'->>slot like slot||'-%'
    then substr(data->'gear'->>slot,length(slot)+2) end as item) chosen
$$;
revoke all on function public.card_look(jsonb) from public,anon,authenticated;

create function public.sync_card_look() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and new.payload->'gear' is not distinct from old.payload->'gear'
    and new.payload->'owned' is not distinct from old.payload->'owned' then return new; end if;
  insert into public.player_card_looks(user_id,look,champion)
    values(new.user_id,public.card_look(new.payload),
      coalesce(new.payload->'gear'->>'frame'='frame-season'
        and jsonb_typeof(new.payload->'owned'->'frame-season')='number',false))
    on conflict(user_id) do update set look=excluded.look,champion=excluded.champion;
  return new;
end $$;
revoke all on function public.sync_card_look() from public,anon,authenticated;
create trigger sync_card after insert or update of payload on public.player_saves
  for each row execute function public.sync_card_look();

insert into public.player_card_looks(user_id,look,champion)
  select user_id,public.card_look(payload),coalesce(payload->'gear'->>'frame'='frame-season'
    and jsonb_typeof(payload->'owned'->'frame-season')='number',false)
  from public.player_saves;

-- A public score or shared room is required. Never expose provider metadata or inventory.
create function public.player_cards(ids uuid[]) returns table(
  user_id uuid,nickname text,look jsonb,champion boolean
) language sql stable security definer set search_path='' as $$
  select n.user_id,n.nickname,coalesce(c.look,public.card_look('{}')),coalesce(c.champion,false)
  from public.player_names n left join public.player_card_looks c using(user_id)
  where n.user_id=any(ids[1:101]) and (
    n.user_id=auth.uid() or exists(select 1 from public.verified_scores s where s.user_id=n.user_id)
    or exists(select 1 from public.duels d where
      (d.host=auth.uid() and d.guest=n.user_id) or (d.guest=auth.uid() and d.host=n.user_id))
  )
$$;
revoke all on function public.player_cards(uuid[]) from public;
grant execute on function public.player_cards(uuid[]) to anon,authenticated;
commit;
