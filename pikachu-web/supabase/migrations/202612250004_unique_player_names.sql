-- Keep public game names separate from sign-in details and provider metadata.
begin;
create function public.clean_nickname(label text) returns text
language sql immutable strict set search_path='' as $$
  select btrim(regexp_replace(
    regexp_replace(normalize(label,NFC), U&'[\00AD\200B-\200F\202A-\202E\2060-\206F\FE00-\FE0F\FEFF]', '', 'g'),
    U&'[[:space:][:cntrl:]\00A0\1680\2000-\200A\2028\2029\202F\205F\3000]+',' ','g'))
$$;
create function public.nickname_key(label text) returns text
language sql immutable strict set search_path='' as $$
  select lower(public.clean_nickname(normalize(label,NFKC)))
$$;
revoke all on function public.clean_nickname(text),public.nickname_key(text) from public,anon,authenticated;

create table public.player_names (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check(char_length(nickname) between 1 and 20),
  name_key text generated always as (public.nickname_key(nickname)) stored unique,
  temporary boolean not null default false
);
alter table public.player_names enable row level security;
revoke all on public.player_names from public,anon,authenticated;

-- Reserve an initial alias on first login or a score from an older client.
create function public.ensure_nickname(owner_id uuid) returns public.player_names
language plpgsql security definer set search_path='' as $$
declare
  row_name public.player_names;
  base text;
  suffix text;
begin
  select * into row_name from public.player_names where user_id=owner_id;
  if found then return row_name; end if;
  select rtrim(left(public.clean_nickname(raw_user_meta_data->>'display_name'),20))
    into base from auth.users where id=owner_id and jsonb_typeof(raw_user_meta_data->'display_name')='string';
  if base is null or base='' or public.nickname_key(base) ~ '[@|]' then
    base:='Người chơi '||left(owner_id::text,5);
  end if;
  for attempt in 0..12 loop
    suffix:=case when attempt=0 then '' else ' #'||left(owner_id::text,4)||case when attempt>1 then attempt::text else '' end end;
    insert into public.player_names(user_id,nickname,temporary)
      values(owner_id,rtrim(left(base,20-char_length(suffix)))||suffix,attempt>0)
      on conflict do nothing returning * into row_name;
    if found then return row_name; end if;
    select * into row_name from public.player_names where user_id=owner_id;
    if found then return row_name; end if;
  end loop;
  raise exception 'cannot allocate nickname';
end $$;
revoke all on function public.ensure_nickname(uuid) from public,anon,authenticated;

-- Keep each existing name with the account that already has verified scores.
do $$
declare owner_id uuid;
begin
  for owner_id in select u.id from auth.users u
    order by exists(select 1 from public.verified_scores s where s.user_id=u.id) desc,
      u.created_at,u.id
  loop
    perform public.ensure_nickname(owner_id);
  end loop;
end $$;

create function public.player_name_available(desired text) returns boolean
language sql stable security definer set search_path='' as $$
  select not exists(select 1 from public.player_names where name_key=public.nickname_key(desired))
$$;
revoke all on function public.player_name_available(text) from public;
grant execute on function public.player_name_available(text) to anon,authenticated;

create function public.my_player_name(desired text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  mine public.player_names;
  label text;
begin
  if me is null then raise exception 'sign in'; end if;
  if desired is null then
    mine:=public.ensure_nickname(me);
  else
    label:=public.clean_nickname(desired);
    if char_length(label) not between 1 and 20 or public.nickname_key(label) ~ '[@|]'
       or label !~ '[[:alnum:]]' then
      return jsonb_build_object('error','invalid_name');
    end if;
    begin
      insert into public.player_names(user_id,nickname) values(me,label)
        on conflict (user_id) do update set nickname=excluded.nickname,temporary=false
        returning * into mine;
    exception when unique_violation then
      return jsonb_build_object('error','name_taken');
    end;
  end if;
  return jsonb_build_object('name',mine.nickname,'temporary',mine.temporary);
end $$;
revoke all on function public.my_player_name(text) from public,anon;
grant execute on function public.my_player_name(text) to authenticated;

-- Centralize score names for classic, adventure and PvP, including older clients.
create function public.score_nickname() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  new.player_name:=(public.ensure_nickname(new.user_id)).nickname;
  return new;
end $$;
revoke all on function public.score_nickname() from public,anon,authenticated;
create trigger use_nickname before insert on public.verified_scores
  for each row execute function public.score_nickname();

create or replace function public.standings(mode text,span text,peers uuid[] default null)
returns table(place bigint,player_name text,score int,elapsed_time int,user_id uuid)
language sql stable security definer set search_path='' as $$
  with calendar as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as today),
  window_start as (
    select (case when span='day' or mode='daily' then today
      when span='week' then date_trunc('week',today::timestamp)::date
      when span in ('season','previous') then today-mod(today-date '2026-01-05',28)
        - case when span='previous' then 28 else 0 end
      else date '2000-01-01' end)::timestamp at time zone 'Asia/Ho_Chi_Minh' as start_at
    from calendar
  ), best as (
    select distinct on (s.user_id) s.* from public.verified_scores s, window_start w
    where s.category=mode and s.played_at>=w.start_at
      and (span<>'previous' or s.played_at<w.start_at+interval '28 days')
      and (peers is null or s.user_id=auth.uid() or s.user_id=any(peers[1:100]))
    order by s.user_id,case when mode='duel' then s.elapsed_ms end, s.score desc,s.elapsed_ms,s.ticket
  ), ranked as (
    select row_number() over(order by case when mode='duel' then b.elapsed_ms end,b.score desc,b.elapsed_ms,b.ticket) as pos,b.* from best b
  ) select r.pos,n.nickname,r.score,r.elapsed_ms/1000,r.user_id
    from ranked r join public.player_names n on n.user_id=r.user_id
    where r.pos<=100 or r.user_id=auth.uid() order by r.pos
$$;
revoke all on function public.standings(text,text,uuid[]) from public;
grant execute on function public.standings(text,text,uuid[]) to anon,authenticated;
commit;
