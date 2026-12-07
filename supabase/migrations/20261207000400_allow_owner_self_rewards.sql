create or replace function public.admin_grant_player_rewards(
  p_target_user_id uuid,
  p_xp_amount bigint,
  p_coin_amount bigint,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_admin_id uuid := (select auth.uid());
  v_reference text := 'admin:' || gen_random_uuid()::text;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if v_admin_id is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.staff_assignments s
    where s.user_id = v_admin_id and s.role in ('owner','administrator')
  ) then
    raise exception 'Only site admins can grant player rewards' using errcode = '42501';
  end if;
  if p_target_user_id is null then
    raise exception 'Choose a player to receive this reward' using errcode = '22023';
  end if;
  if p_target_user_id = v_admin_id and not exists (
    select 1 from public.staff_assignments s
    where s.user_id = v_admin_id and s.role = 'owner'
  ) then
    raise exception 'Only the site owner can grant rewards to their own account' using errcode = '42501';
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
$function$;
