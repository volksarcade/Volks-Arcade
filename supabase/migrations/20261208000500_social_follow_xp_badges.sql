create table if not exists public.social_follow_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('twitch','youtube')),
  external_id text not null,
  awarded_at timestamptz not null default now(),
  primary key (user_id, provider),
  unique (provider, external_id)
);

alter table public.social_follow_badges enable row level security;
revoke all on public.social_follow_badges from public, anon, authenticated;
grant select (user_id, provider) on public.social_follow_badges to authenticated;

drop policy if exists social_follow_badges_public_read on public.social_follow_badges;
create policy social_follow_badges_public_read
on public.social_follow_badges for select to authenticated
using (
  auth.uid() = user_id
  or exists (select 1 from public.profiles p where p.id = social_follow_badges.user_id and p.is_public is true)
);

create or replace function public.award_social_follow_badge(p_provider text, p_external_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  target_user uuid := auth.uid();
  inserted_user uuid;
begin
  if target_user is null then raise exception 'Sign in to claim this reward'; end if;
  if p_provider not in ('twitch','youtube') then raise exception 'Unsupported social platform'; end if;
  if nullif(btrim(p_external_id),'') is null or length(p_external_id) > 180 then raise exception 'Invalid social account'; end if;

  insert into public.social_follow_badges(user_id,provider,external_id)
  values (target_user,p_provider,btrim(p_external_id))
  on conflict do nothing
  returning user_id into inserted_user;

  if inserted_user is null then
    if exists (select 1 from public.social_follow_badges b where b.user_id=target_user and b.provider=p_provider) then
      return false;
    end if;
    raise exception 'That social account has already claimed a VA reward';
  end if;

  insert into public.xp_ledger(user_id,amount,source,reference_id)
  values(target_user,100,'social-follow',p_provider)
  on conflict(user_id,source,reference_id) do nothing;

  update public.xp_wallets
  set lifetime_xp=lifetime_xp+100,spendable_xp=spendable_xp+100,updated_at=now()
  where user_id=target_user;

  return true;
end
$function$;

revoke all on function public.award_social_follow_badge(text,text) from public, anon;
grant execute on function public.award_social_follow_badge(text,text) to authenticated;

create or replace function public.public_member_social_badges()
returns table(user_id uuid, provider text)
language sql
stable
security invoker
set search_path = ''
as $function$
  select badge.user_id,badge.provider
  from public.social_follow_badges badge
  order by badge.awarded_at;
$function$;

revoke all on function public.public_member_social_badges() from public, anon;
grant execute on function public.public_member_social_badges() to authenticated;
