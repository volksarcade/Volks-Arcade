create table if not exists public.admin_reward_grants (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id) on delete restrict,
  target_user_id uuid not null references auth.users(id) on delete restrict,
  xp_amount bigint not null default 0 check (xp_amount >= 0),
  coin_amount bigint not null default 0 check (coin_amount >= 0),
  reason text not null check (char_length(trim(reason)) between 1 and 240),
  created_at timestamptz not null default now()
);
alter table public.admin_reward_grants enable row level security;
revoke all on table public.admin_reward_grants from public, anon, authenticated;

create or replace function public.admin_grant_player_rewards(
  p_target_user_id uuid,
  p_xp_amount bigint,
  p_coin_amount bigint,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_reference text := 'admin:' || gen_random_uuid()::text;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if v_admin_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if not exists (
    select 1 from public.staff_assignments s
    where s.user_id = v_admin_id and s.role in ('owner','administrator')
  ) then raise exception 'Only site admins can grant player rewards' using errcode = '42501'; end if;
  if p_target_user_id is null or p_target_user_id = v_admin_id then
    raise exception 'Choose another player to receive this reward' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_target_user_id) then
    raise exception 'Player account not found' using errcode = '22023';
  end if;
  if p_xp_amount is null or p_coin_amount is null
     or p_xp_amount < 0 or p_coin_amount < 0
     or p_xp_amount > 1000000 or p_coin_amount > 1000000
     or (p_xp_amount = 0 and p_coin_amount = 0) then
    raise exception 'Enter an XP or coin amount from 1 to 1,000,000' using errcode = '22023';
  end if;
  if char_length(v_reason) not between 1 and 240 then
    raise exception 'Add a short reason for the reward (up to 240 characters)' using errcode = '22023';
  end if;

  insert into public.xp_wallets(user_id,lifetime_xp,spendable_xp,va_coins,updated_at)
  values(p_target_user_id,p_xp_amount,p_xp_amount,p_coin_amount,now())
  on conflict(user_id) do update set
    lifetime_xp = public.xp_wallets.lifetime_xp + excluded.lifetime_xp,
    spendable_xp = public.xp_wallets.spendable_xp + excluded.spendable_xp,
    va_coins = public.xp_wallets.va_coins + excluded.va_coins,
    updated_at = now();

  if p_xp_amount > 0 then
    insert into public.xp_ledger(user_id,amount,source,reference_id)
    values(p_target_user_id,p_xp_amount,'admin_grant',v_reference)
    on conflict(user_id,source,reference_id) do nothing;
  end if;
  if p_coin_amount > 0 then
    insert into public.store_coin_ledger(user_id,amount,source,reference_id)
    values(p_target_user_id,p_coin_amount,'admin_grant',v_reference)
    on conflict do nothing;
  end if;
  insert into public.admin_reward_grants(admin_id,target_user_id,xp_amount,coin_amount,reason)
  values(v_admin_id,p_target_user_id,p_xp_amount,p_coin_amount,v_reason);

  return jsonb_build_object('xp_added',p_xp_amount,'coins_added',p_coin_amount);
end;
$$;
revoke all on function public.admin_grant_player_rewards(uuid,bigint,bigint,text) from public, anon;
grant execute on function public.admin_grant_player_rewards(uuid,bigint,bigint,text) to authenticated;

create table if not exists public.arcade_weekly_game_winners (
  week_start date not null,
  game_key text not null check (game_key = any(array['snake','ladders','tetris','checkers','connect-four','noughts','chess','dino','flappy-bird','pong','breakout','pacman']::text[])),
  user_id uuid not null references auth.users(id) on delete cascade,
  best_score bigint not null check (best_score >= 0),
  finalized_at timestamptz not null default now(),
  primary key (week_start,game_key,user_id)
);
alter table public.arcade_weekly_game_winners enable row level security;
revoke all on table public.arcade_weekly_game_winners from public, anon, authenticated;
create index if not exists arcade_weekly_game_winners_user_week_idx
  on public.arcade_weekly_game_winners(user_id,week_start desc,game_key);

create or replace function public.finalize_arcade_game_week(p_week_start date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_week date := date_trunc('week', timezone('UTC', now()))::date;
  v_start timestamptz;
  v_end timestamptz;
begin
  if p_week_start is null or extract(isodow from p_week_start) <> 1 or p_week_start >= v_current_week then
    raise exception 'Only a completed UTC week can be finalized';
  end if;
  v_start := p_week_start::timestamp at time zone 'UTC';
  v_end := (p_week_start + 7)::timestamp at time zone 'UTC';

  delete from public.arcade_weekly_game_winners where week_start = p_week_start;
  insert into public.arcade_weekly_game_winners(week_start,game_key,user_id,best_score)
  with verified_scores as (
    select r.game_key,r.user_id,max(r.score)::bigint as best_score
    from public.verified_arcade_runs r
    where r.finished_at >= v_start and r.finished_at < v_end and r.score is not null
    group by r.game_key,r.user_id
    union all
    select 'snake'::text,s.user_id,max(s.score)::bigint
    from public.arcade_snake_runs s
    where s.finished_at >= v_start and s.finished_at < v_end and s.score is not null
    group by s.user_id
  ), ranked as (
    select game_key,user_id,best_score,
      rank() over(partition by game_key order by best_score desc) as place
    from verified_scores
  )
  select p_week_start,game_key,user_id,best_score
  from ranked where place = 1;
end;
$$;
revoke all on function public.finalize_arcade_game_week(date) from public, anon, authenticated;

create or replace function public.finalize_previous_arcade_game_week()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_current_week date := date_trunc('week', timezone('UTC', now()))::date;
begin
  perform public.finalize_arcade_game_week(v_current_week - 7);
end;
$$;
revoke all on function public.finalize_previous_arcade_game_week() from public, anon, authenticated;

do $$
declare
  v_current_week date := date_trunc('week', timezone('UTC', now()))::date;
  v_week date;
begin
  for v_week in
    select generate_series(v_current_week - 21, v_current_week - 7, interval '7 days')::date
  loop
    perform public.finalize_arcade_game_week(v_week);
  end loop;
end;
$$;

select cron.schedule(
  'volks-arcade-weekly-game-winners',
  '5 0 * * 1',
  'select public.finalize_previous_arcade_game_week();'
);

create or replace function public.weekly_arcade_game_leaderboard()
returns table(game_key text,user_id uuid,username text,score bigint,place bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_week_start date := date_trunc('week', timezone('UTC', now()))::date;
  v_start timestamptz;
  v_end timestamptz;
begin
  if v_uid is null then raise exception 'Sign in to view weekly game rankings' using errcode = '42501'; end if;
  v_start := v_week_start::timestamp at time zone 'UTC';
  v_end := (v_week_start + 7)::timestamp at time zone 'UTC';
  return query
  with verified_scores as (
    select r.game_key,r.user_id,max(r.score)::bigint as best_score
    from public.verified_arcade_runs r
    where r.finished_at >= v_start and r.finished_at < v_end and r.score is not null
    group by r.game_key,r.user_id
    union all
    select 'snake'::text,s.user_id,max(s.score)::bigint
    from public.arcade_snake_runs s
    where s.finished_at >= v_start and s.finished_at < v_end and s.score is not null
    group by s.user_id
  ), ranked as (
    select x.game_key,x.user_id,p.username,x.best_score,
      rank() over(partition by x.game_key order by x.best_score desc) as player_place
    from verified_scores x
    join public.profiles p on p.id=x.user_id and p.is_public is true
  )
  select r.game_key,r.user_id,r.username,r.best_score,r.player_place
  from ranked r where r.player_place <= 3
  order by r.game_key,r.player_place,r.username;
end;
$$;
revoke all on function public.weekly_arcade_game_leaderboard() from public, anon;
grant execute on function public.weekly_arcade_game_leaderboard() to authenticated;

create or replace function public.weekly_game_winner_achievements(p_user_id uuid)
returns table(game_key text,streak_weeks integer,latest_week_start date,best_score bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_current_week date := date_trunc('week', timezone('UTC', now()))::date;
begin
  if v_uid is null then raise exception 'Sign in to view player achievements' using errcode = '42501'; end if;
  if p_user_id is null then raise exception 'Player not found' using errcode = '22023'; end if;
  if p_user_id <> v_uid
     and not exists (select 1 from public.profiles p where p.id=p_user_id and p.is_public is true)
     and not exists (select 1 from public.staff_assignments s where s.user_id=v_uid and s.role in ('owner','administrator')) then
    raise exception 'This player profile is private' using errcode = '42501';
  end if;
  return query
  with recursive latest as (
    select w.game_key,max(w.week_start) as latest_week
    from public.arcade_weekly_game_winners w
    where w.user_id=p_user_id and w.week_start < v_current_week
    group by w.game_key
  ), streak(game_key,week_start,streak_weeks) as (
    select l.game_key,l.latest_week,1 from latest l
    union all
    select s.game_key,s.week_start-7,s.streak_weeks+1
    from streak s
    where exists (
      select 1 from public.arcade_weekly_game_winners w
      where w.user_id=p_user_id and w.game_key=s.game_key and w.week_start=s.week_start-7
    )
  )
  select s.game_key,max(s.streak_weeks)::integer,l.latest_week,w.best_score
  from streak s
  join latest l on l.game_key=s.game_key
  join public.arcade_weekly_game_winners w
    on w.user_id=p_user_id and w.game_key=s.game_key and w.week_start=l.latest_week
  group by s.game_key,l.latest_week,w.best_score
  order by s.game_key;
end;
$$;
revoke all on function public.weekly_game_winner_achievements(uuid) from public, anon;
grant execute on function public.weekly_game_winner_achievements(uuid) to authenticated;