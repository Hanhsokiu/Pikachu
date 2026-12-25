-- New rooms are isolated from live V2 races. Only the Edge verifier submits pair counts.
begin;
create table public.duels (
  code text primary key default upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
  host uuid not null references auth.users on delete cascade,
  guest uuid references auth.users on delete cascade,
  queue boolean not null default false,
  created_at timestamptz not null default now(),
  starts timestamptz, seed int not null default floor(random()*2147483647)::int,
  a int not null default 0, b int not null default 0,
  a_emoji text default '', b_emoji text default '',
  seen_a timestamptz, seen_b timestamptz,
  proof_a int, proof_b int, first_at timestamptz,
  winner text, reason text, ended timestamptz,
  again_a boolean default false, again_b boolean default false, next_code text,
  check(host<>guest)
);
create index duels_created on public.duels(created_at);
alter table public.duels enable row level security;
revoke all on public.duels from public,anon,authenticated;
grant select on public.duels to authenticated,service_role;
create policy participants on public.duels for select to authenticated
  using ((select auth.uid()) in (host,guest));
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime' and not puballtables) then
    alter publication supabase_realtime add table public.duels;
  end if;
end $$;

-- Call under a row lock. A result, once decided, cannot be overwritten.
create function public.duel_resolve(r public.duels, t timestamptz) returns public.duels
language plpgsql set search_path='' as $$
declare
  dead_a boolean := t>r.seen_a+interval '15 seconds';
  dead_b boolean := t>r.seen_b+interval '15 seconds';
begin
  if r.winner is not null or r.guest is null then return r; end if;
  if r.first_at is not null then
    if r.proof_a=32 and r.proof_b=32 then
      r.winner:='draw'; r.reason:='photo';
    elsif t>=r.first_at+interval '300 milliseconds' then
      r.winner:=case when r.proof_a=32 then r.host else r.guest end;
      r.reason:='finish';
    end if;
  elsif dead_a or dead_b then
    r.winner:=case when dead_a and dead_b then 'draw' when dead_a then r.guest::text else r.host::text end;
    r.reason:='disconnect';
  elsif t>=r.starts+interval '120 seconds' and
      ((r.proof_a is not null and r.proof_b is not null) or t>=r.starts+interval '125 seconds') then
    r.a:=coalesce(r.proof_a,0); r.b:=coalesce(r.proof_b,0);
    r.winner:=case when r.a=r.b then 'draw' when r.a>r.b then r.host::text else r.guest::text end;
    r.reason:='timeout';
  end if;
  if r.winner is not null then
    update public.duels set winner=r.winner,reason=r.reason,ended=coalesce(r.first_at,t),a=r.a,b=r.b
      where code=r.code returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.duel_resolve(public.duels,timestamptz) from public,anon,authenticated;

create function public.duel_play(op text,room_code text,progress int,reaction text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); r public.duels; child public.duels;
  t timestamptz; mine boolean;
begin
  if me is null then raise exception 'sign in'; end if;
  if op in ('create','join','match') then
    perform pg_advisory_xact_lock(hashtext('duel_queue_v3'));
    delete from public.duels where created_at<now()-interval '1 day' or (host=me and guest is null);
    if op<>'create' then
      select * into r from public.duels d where d.guest is null and d.host<>me
        and d.created_at>now()-interval '5 minutes'
        and ((op='join' and d.code=room_code) or (op='match' and d.queue and d.seen_a>now()-interval '10 seconds'))
        order by d.created_at limit 1 for update;
    end if;
    if r.code is not null then
      t:=clock_timestamp()+interval '5 seconds';
      update public.duels set guest=me,starts=t,seen_a=t,seen_b=t where code=r.code returning * into r;
    elsif op='join' then raise exception 'room closed';
    else
      insert into public.duels(host,queue,seen_a) values(me,op='match',now()) returning * into r;
    end if;
  else
    select * into r from public.duels d where d.code=room_code and me in (d.host,d.guest)
      and d.created_at>now()-interval '10 minutes' for update;
    if r.code is null then raise exception 'room closed'; end if;
    t:=clock_timestamp(); mine:=me=r.host;
    r:=public.duel_resolve(r,t);
    if r.guest is null then
      if op='leave' then delete from public.duels where code=r.code; return '{}'::jsonb; end if;
      if t>=r.created_at+interval '5 minutes' then raise exception 'room closed'; end if;
      if r.queue then update public.duels set seen_a=t where code=r.code; end if;
    elsif op='leave' and r.winner is null and r.first_at is null then
      update public.duels set winner=case when mine then r.guest else r.host end,
        reason='quit',ended=t where code=r.code returning * into r;
    elsif op='again' and r.winner is not null and r.next_code is null then
      if t>r.ended+interval '60 seconds' then raise exception 'expired'; end if;
      if mine then r.again_a:=true; else r.again_b:=true; end if;
      if r.again_a and r.again_b then
        t:=t+interval '3 seconds';
        insert into public.duels(host,guest,starts,seen_a,seen_b) values(r.host,r.guest,t,t,t)
          returning * into child;
        r.next_code:=child.code;
      end if;
      update public.duels set again_a=r.again_a,again_b=r.again_b,next_code=r.next_code
        where code=r.code returning * into r;
    elsif op='cancel' and r.winner is not null and r.next_code is null then
      update public.duels set again_a=case when mine then false else again_a end,
        again_b=case when mine then again_b else false end where code=r.code returning * into r;
    elsif op='read' and r.winner is null and t>=r.starts then
      if progress is null or progress not between 0 and 32 or reaction is null or reaction not in ('','👏','🔥')
        then raise exception 'invalid'; end if;
      if mine and (r.a<progress or r.a_emoji<>reaction or t-r.seen_a>=interval '2 seconds') then
        update public.duels set a=greatest(a,progress),a_emoji=reaction,seen_a=t where code=r.code returning * into r;
      elsif not mine and (r.b<progress or r.b_emoji<>reaction or t-r.seen_b>=interval '2 seconds') then
        update public.duels set b=greatest(b,progress),b_emoji=reaction,seen_b=t where code=r.code returning * into r;
      end if;
    end if;
  end if;
  return to_jsonb(r)||jsonb_build_object('server_time',clock_timestamp());
end $$;
revoke all on function public.duel_play(text,text,int,text) from public,anon;
grant execute on function public.duel_play(text,text,int,text) to authenticated;

create function public.duel_submit(room_code text,player uuid,pairs int,points int,player_label text,ms int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  r public.duels; t timestamptz; mine boolean; ticket_id uuid; elapsed int;
begin
  select * into r from public.duels d where d.code=room_code and d.guest is not null
    and player in (d.host,d.guest) for update;
  if r.code is null or pairs not between 0 and 32 then raise exception 'invalid'; end if;
  t:=clock_timestamp(); mine:=player=r.host;
  r:=public.duel_resolve(r,t);
  if r.winner is null and (case when mine then r.proof_a else r.proof_b end) is null then
    elapsed:=floor(extract(epoch from t-r.starts)*1000);
    if elapsed<ms-1000 or elapsed>125000 or (pairs<32 and elapsed<119000) then raise exception 'invalid time'; end if;
    if pairs=32 then
      insert into public.rank_tickets(user_id,config,room) values(player,jsonb_build_object('mode','duel','seed',r.seed),r.code)
        returning id into ticket_id;
      insert into public.verified_scores(ticket,user_id,room,player_name,category,score,elapsed_ms,played_at)
        values(ticket_id,player,r.code,player_label,'duel',points,elapsed,r.starts);
    end if;
    update public.duels set
      proof_a=case when mine then pairs else proof_a end,proof_b=case when mine then proof_b else pairs end,
      a=case when mine then pairs else a end,b=case when mine then b else pairs end,
      first_at=case when pairs=32 then coalesce(first_at,t) else first_at end
      where code=r.code returning * into r;
    r:=public.duel_resolve(r,t);
  end if;
  return to_jsonb(r)||jsonb_build_object('server_time',clock_timestamp());
end $$;
revoke all on function public.duel_submit(text,uuid,int,int,text,int) from public,anon,authenticated;
grant execute on function public.duel_submit(text,uuid,int,int,text,int) to service_role;
commit;
