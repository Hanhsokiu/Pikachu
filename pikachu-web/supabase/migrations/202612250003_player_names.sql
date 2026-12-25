-- Keep score history immutable. Resolve only the public nickname after ranking by account ID.
begin;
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
  ) select r.pos,
      case when jsonb_typeof(u.raw_user_meta_data->'display_name')='string'
                 and nick.label<>'' and nick.label !~ '[@＠|]'
           then rtrim(left(nick.label,20))
           when r.player_name !~ '[@＠|]' then r.player_name
           else 'Người chơi '||left(r.user_id::text,5) end,
      r.score,r.elapsed_ms/1000,r.user_id
    from ranked r join auth.users u on u.id=r.user_id
    cross join lateral (
      select btrim(regexp_replace(u.raw_user_meta_data->>'display_name',
        U&'[[:space:][:cntrl:]\200B-\200F\202A-\202E\2060-\206F\FEFF]+',' ','g')) as label
    ) nick
    where r.pos<=100 or r.user_id=auth.uid() order by r.pos
$$;
revoke all on function public.standings(text,text,uuid[]) from public;
grant execute on function public.standings(text,text,uuid[]) to anon,authenticated;
commit;
