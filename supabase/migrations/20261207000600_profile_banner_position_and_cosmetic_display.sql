alter table public.profiles
  add column if not exists banner_position jsonb not null default '{"x":50,"y":50}'::jsonb;

create or replace function public.public_member_profile_v2(p_user_id uuid)
returns table(user_id uuid, username text, bio text, favorite_games text[], avatar_url text, show_online boolean, created_at timestamptz, lifetime_xp bigint, faction_memberships jsonb, equipped_cosmetics jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in to view player profiles';
  end if;
  return query
    select p.id, p.username, p.bio, p.favorite_games, p.avatar_url, p.show_online, p.created_at,
           coalesce(w.lifetime_xp, 0)::bigint,
           coalesce((
             select jsonb_agg(jsonb_build_object(
               'faction_id', fm.faction_id,
               'rank_key', fm.rank_key,
               'is_leader', fm.is_leader
             ) order by fm.faction_id)
             from public.faction_memberships fm where fm.user_id = p.id
           ), '[]'::jsonb),
           coalesce(p.equipped_cosmetics, '{}'::jsonb) || jsonb_build_object(
             '_banner_url', p.banner_url,
             '_banner_position', p.banner_position
           )
    from public.profiles p
    left join public.xp_wallets w on w.user_id = p.id
    where p.id = p_user_id and p.is_public is true;
end
$$;

create or replace function public.public_member_profile_by_username_v2(p_username text)
returns table(user_id uuid, username text, bio text, favorite_games text[], avatar_url text, show_online boolean, created_at timestamptz, lifetime_xp bigint, faction_memberships jsonb, equipped_cosmetics jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in to view player profiles';
  end if;
  return query
    select p.id, p.username, p.bio, p.favorite_games, p.avatar_url, p.show_online, p.created_at,
           coalesce(w.lifetime_xp, 0)::bigint,
           coalesce((
             select jsonb_agg(jsonb_build_object(
               'faction_id', fm.faction_id,
               'rank_key', fm.rank_key,
               'is_leader', fm.is_leader
             ) order by fm.faction_id)
             from public.faction_memberships fm where fm.user_id = p.id
           ), '[]'::jsonb),
           coalesce(p.equipped_cosmetics, '{}'::jsonb) || jsonb_build_object(
             '_banner_url', p.banner_url,
             '_banner_position', p.banner_position
           )
    from public.profiles p
    left join public.xp_wallets w on w.user_id = p.id
    where lower(p.username) = lower(trim(p_username)) and p.is_public is true
    order by p.created_at desc
    limit 1;
end
$$;
