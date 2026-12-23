alter table public.social_follow_badges drop constraint if exists social_follow_badges_provider_check;
alter table public.social_follow_badges add constraint social_follow_badges_provider_check check (provider = any (array['twitch','youtube','kick']::text[]));

create table if not exists public.kick_social_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  external_id text not null unique,
  username text not null,
  connected_at timestamptz not null default now()
);
alter table public.kick_social_links enable row level security;
revoke all on public.kick_social_links from public, anon, authenticated;
grant all on public.kick_social_links to service_role;

create table if not exists public.kick_oauth_states (
  state text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  code_verifier text not null,
  expires_at timestamptz not null
);
alter table public.kick_oauth_states enable row level security;
revoke all on public.kick_oauth_states from public, anon, authenticated;
grant all on public.kick_oauth_states to service_role;

create or replace function public.award_kick_follow_badge(p_external_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  target_user uuid;
  inserted_user uuid;
begin
  if nullif(btrim(p_external_id),'') is null or length(p_external_id) > 180 then
    raise exception 'Invalid Kick account';
  end if;
  select l.user_id into target_user
  from public.kick_social_links l
  where l.external_id = btrim(p_external_id);
  if target_user is null then return false; end if;

  insert into public.social_follow_badges(user_id,provider,external_id)
  values (target_user,'kick',btrim(p_external_id))
  on conflict do nothing
  returning user_id into inserted_user;

  if inserted_user is null then return false; end if;

  insert into public.xp_ledger(user_id,amount,source,reference_id)
  values(target_user,100,'social-follow','kick')
  on conflict(user_id,source,reference_id) do nothing;

  update public.xp_wallets
  set lifetime_xp=lifetime_xp+100,spendable_xp=spendable_xp+100,updated_at=now()
  where user_id=target_user;

  return true;
end
$function$;
revoke all on function public.award_kick_follow_badge(text) from public, anon, authenticated;
grant execute on function public.award_kick_follow_badge(text) to service_role;