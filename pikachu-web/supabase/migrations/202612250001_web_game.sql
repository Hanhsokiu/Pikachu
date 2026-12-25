-- Apply once in the existing game's Supabase project. Keep old scores as an archive.
begin;
-- Abort on any naming collision rather than altering an existing table's policies.
create table public.player_saves (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision>0),
  payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=4000000)
);
alter table public.player_saves enable row level security;
revoke all on public.player_saves from public,anon,authenticated;
grant select,insert,update on public.player_saves to authenticated;
create policy own_save on public.player_saves to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

create table public.duel_rooms (
  code text primary key default upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
  host uuid not null references auth.users(id) on delete cascade,
  guest uuid references auth.users(id) on delete cascade,
  seed integer not null default floor(random()*2147483647)::integer,
  queue boolean not null default false,
  created_at timestamptz not null default now(), starts timestamptz,
  a int default 0,b int default 0,a_emoji text default '',b_emoji text default '',
  check (host<>guest)
);
create index duel_queue on public.duel_rooms(created_at) where guest is null;
create table public.rank_tickets (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  config jsonb not null, room text, created_at timestamptz not null default now()
);
create index tickets_user on public.rank_tickets(user_id,created_at);
create table public.verified_scores (
  ticket uuid primary key references public.rank_tickets(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  room text, player_name text not null check(char_length(player_name) between 1 and 20),
  category text not null, score integer not null check(score>=0),
  elapsed_ms integer not null check(elapsed_ms>0), played_at timestamptz not null
);
create unique index duel_entry on public.verified_scores(room,user_id) where room is not null;
create index verified_period on public.verified_scores(category,played_at,user_id,score desc);
alter table public.duel_rooms enable row level security;
alter table public.rank_tickets enable row level security;
alter table public.verified_scores enable row level security;
revoke all on public.duel_rooms, public.rank_tickets, public.verified_scores from public,anon,authenticated;
grant select,insert,update,delete on public.duel_rooms, public.rank_tickets, public.verified_scores to service_role;

-- Room progress is for display only. Only the verifier decides a winner.
create function public.race(op text,room_code text,progress int,reaction text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  r public.duel_rooms;
  champion text;
begin
  if me is null then raise exception 'sign in'; end if;
  if op in ('create','match','join') then
    perform pg_advisory_xact_lock(hashtext('noicap_rooms'));
    delete from public.duel_rooms where created_at<now()-interval '1 day' or (host=me and guest is null);
    if op in ('join','match') then
      select * into r from public.duel_rooms d where d.host<>me and d.guest is null
        and d.created_at>now()-interval '5 minutes'
        and ((op='match' and d.queue) or (op='join' and d.code=room_code))
        order by d.created_at limit 1 for update;
    end if;
    if r.code is not null then
      update public.duel_rooms set guest=me,starts=clock_timestamp()+interval '5 seconds' where code=r.code returning * into r;
    elsif op='join' then raise exception 'room closed';
    else
      insert into public.duel_rooms(host,queue) values(me,op='match') returning * into r;
    end if;
  elsif op='leave' then
    delete from public.duel_rooms where code=room_code and host=me and guest is null;
    return '{}'::jsonb;
  elsif op='read' then
    select * into r from public.duel_rooms d where d.code=room_code and me in (d.host,d.guest)
      and d.created_at>now()-interval '10 minutes' and (d.guest is not null or d.created_at>now()-interval '5 minutes');
    if r.code is null then raise exception 'room closed'; end if;
    if r.starts<=now() and now()<r.starts+interval '125 seconds' then
      if progress not between 0 and 32 or reaction not in ('','👏','🔥') then raise exception 'invalid'; end if;
      if me=r.host and (r.a<progress or r.a_emoji<>reaction) then
        update public.duel_rooms set a=greatest(a,progress),a_emoji=reaction where code=r.code returning * into r;
      elsif me=r.guest and (r.b<progress or r.b_emoji<>reaction) then
        update public.duel_rooms set b=greatest(b,progress),b_emoji=reaction where code=r.code returning * into r;
      end if;
    end if;
  else raise exception 'invalid'; end if;
  select user_id::text into champion from public.verified_scores where room=r.code order by elapsed_ms,ticket limit 1;
  if champion is null and now()>r.starts+interval '125 seconds' then champion='draw'; end if;
  return to_jsonb(r)||jsonb_build_object('winner',champion,'server_time',clock_timestamp());
end $$;
revoke all on function public.race(text,text,int,text) from public,anon;
grant execute on function public.race(text,text,int,text) to authenticated;

-- Each period includes a player's best verified result and their rank beyond the top 100.
create function public.standings(mode text,span text,peers uuid[] default null)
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
  ) select r.pos,r.player_name,r.score,r.elapsed_ms/1000,r.user_id from ranked r
    where r.pos<=100 or r.user_id=auth.uid() order by r.pos
$$;
revoke all on function public.standings(text,text,uuid[]) from public;
grant execute on function public.standings(text,text,uuid[]) to anon,authenticated;
-- Previous season grants a purely cosmetic frame. Results are recomputed from verified scores.
create function public.season_reward() returns int language sql stable security definer set search_path='' as $$
  select min(s.place)::integer
  from unnest(array['classic_relax','classic_easy','classic_normal','classic_advanced','classic_hard',
      'adventure','duel','blitz','overload','evolve']) as categories(mode)
  cross join lateral public.standings(categories.mode,'previous',null) as s
  where s.user_id=auth.uid()
$$;
revoke all on function public.season_reward() from public,anon;
grant execute on function public.season_reward() to authenticated;
commit;
