CREATE OR REPLACE FUNCTION public.fulfill_va_plus_tier_order(p_order_id text, p_capture_id text, p_user_id uuid, p_target_tier smallint, p_amount_pence integer, p_currency text, p_custom_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  order_row public.va_plus_orders%rowtype;
  app_id uuid;
  lifetime_donations numeric(12,2);
  unlocked_tier smallint;
  tier_to_award smallint;
  award_xp bigint;
  award_coins bigint;
  inserted_tier smallint;
  total_xp bigint := 0;
  total_coins bigint := 0;
  prior_tier smallint := 0;
begin
  if p_order_id is null or p_capture_id is null or p_user_id is null or p_custom_id <> p_user_id::text
     or p_currency <> 'GBP' or p_amount_pence <= 0 then raise exception 'Invalid VA Plus payment reference'; end if;
  perform 1 from auth.users where id=p_user_id for update;
  if not found then raise exception 'Player account not found'; end if;
  select * into order_row from public.va_plus_orders where paypal_order_id=p_order_id and user_id=p_user_id for update;
  if not found then raise exception 'VA Plus payment order not found'; end if;
  if order_row.status='completed' then
    return jsonb_build_object('already_fulfilled',true,'tier',order_row.target_tier,'amount_pence',order_row.amount_pence,'coins_awarded',0,'xp_awarded',0);
  end if;
  if order_row.target_tier<>p_target_tier or order_row.amount_pence<>p_amount_pence or order_row.currency<>p_currency then
    raise exception 'Payment does not match the VA Plus order';
  end if;
  insert into public.support_applications(user_id,category,provider,plan_key,external_reference,status,reviewed_at,donation_amount_gbp)
  values(p_user_id,'donation','PayPal verified checkout','VA Plus Tier '||p_target_tier::text,p_capture_id,'approved',now(),(p_amount_pence::numeric/100))
  returning id into app_id;
  select coalesce(sum(donation_amount_gbp),0)::numeric(12,2) into lifetime_donations from public.support_applications
    where user_id=p_user_id and status='approved' and category='donation';
  select coalesce(max(tier),0)::smallint into prior_tier from public.va_plus_tier_awards where user_id=p_user_id;
  unlocked_tier:=greatest(prior_tier,case when lifetime_donations>=250 then 5 when lifetime_donations>=100 then 4 when lifetime_donations>=50 then 3 when lifetime_donations>=25 then 2 when lifetime_donations>=5 then 1 else 0 end);
  for tier_to_award in 1..unlocked_tier loop
    award_xp:=case tier_to_award when 1 then 50 when 2 then 125 when 3 then 250 when 4 then 500 else 1250 end;
    award_coins:=case tier_to_award when 1 then 100 when 2 then 250 when 3 then 500 when 4 then 1000 else 10000 end;
    inserted_tier:=null;
    insert into public.va_plus_tier_awards(user_id,tier,xp_amount,coin_amount) values(p_user_id,tier_to_award,award_xp,award_coins)
      on conflict(user_id,tier) do nothing returning tier into inserted_tier;
    if inserted_tier is not null then
      if tier_to_award=3 then
        insert into public.store_purchases(user_id,item_id,price_coins) values(p_user_id,'crimson-frame',0) on conflict(user_id,item_id) do nothing;
      elsif tier_to_award=4 then
        insert into public.store_purchases(user_id,item_id,price_coins) values(p_user_id,'neon-banner',0) on conflict(user_id,item_id) do nothing;
      elsif tier_to_award=5 then
        insert into public.store_purchases(user_id,item_id,price_coins) values(p_user_id,'legendary-effect',0) on conflict(user_id,item_id) do nothing;
      end if;
      insert into public.xp_wallets(user_id,lifetime_xp,spendable_xp,va_coins,updated_at) values(p_user_id,award_xp,award_xp,award_coins,now())
        on conflict(user_id) do update set lifetime_xp=public.xp_wallets.lifetime_xp+excluded.lifetime_xp,
          spendable_xp=public.xp_wallets.spendable_xp+excluded.spendable_xp,va_coins=public.xp_wallets.va_coins+excluded.va_coins,updated_at=now();
      insert into public.xp_ledger(user_id,amount,source,reference_id) values(p_user_id,award_xp,'va_plus_tier','tier-'||tier_to_award::text)
        on conflict(user_id,source,reference_id) do nothing;
      insert into public.store_coin_ledger(user_id,amount,source,reference_id) values(p_user_id,award_coins,'va_plus_tier','tier-'||tier_to_award::text)
        on conflict(user_id,source,reference_id) do nothing;
      total_xp:=total_xp+award_xp; total_coins:=total_coins+award_coins;
    end if;
  end loop;
  insert into public.notifications(user_id,kind,title,body,target_url) values(p_user_id,'support_approved','VA Plus tier unlocked',
    'Your PayPal payment is confirmed. Your VA Plus tier and its one-time VA Coins and XP rewards have been added.','#premium');
  update public.va_plus_orders set status='completed',capture_id=p_capture_id,support_application_id=app_id,completed_at=now() where paypal_order_id=p_order_id;
  return jsonb_build_object('already_fulfilled',false,'tier',unlocked_tier,'amount_pence',p_amount_pence,'coins_awarded',total_coins,'xp_awarded',total_xp);
end;
$function$;

CREATE OR REPLACE FUNCTION public.review_support_application(p_application_id uuid, p_approve boolean, p_duration_months integer, p_donation_amount_gbp numeric)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  app public.support_applications%rowtype;
  entitlement_end timestamptz;
  verified_amount numeric(10,2);
  lifetime_donations numeric(12,2) := 0;
  supporter_exists boolean := false;
  unlocked_tier smallint := 0;
  tier_to_award smallint;
  award_xp bigint;
  award_coins bigint;
  inserted_tier smallint;
  prior_tier smallint := 0;
begin
  if (select auth.uid()) is null or not public.is_staff_for('review-premium') then raise exception 'Not authorized'; end if;
  select * into app from public.support_applications where id=p_application_id and status='pending' for update;
  if not found then raise exception 'Support request is not pending'; end if;
  if p_approve and app.category='subscription' then
    if p_duration_months < 1 or p_duration_months > 24 then raise exception 'Subscription duration must be between 1 and 24 months'; end if;
    entitlement_end := now() + pg_catalog.make_interval(months => p_duration_months);
    insert into public.entitlements(user_id,entitlement_key,source,starts_at,ends_at,external_reference)
    values(app.user_id,'premium','support_application',now(),entitlement_end,app.id::text);
  elsif p_approve and app.category='donation' then
    verified_amount := round(coalesce(p_donation_amount_gbp,app.donation_amount_gbp),2);
    if verified_amount is null or verified_amount<=0 then raise exception 'Enter the verified donation amount in GBP before approving'; end if;
  end if;
  update public.support_applications
    set status=case when p_approve then 'approved' else 'denied' end,
        donation_amount_gbp=case when app.category='donation' and p_approve then verified_amount else donation_amount_gbp end,
        reviewed_by=(select auth.uid()), reviewed_at=now()
    where id=app.id;
  if p_approve then
    select coalesce(sum(donation_amount_gbp),0)::numeric(12,2) into lifetime_donations
    from public.support_applications where user_id=app.user_id and status='approved' and category='donation';
    select exists(select 1 from public.support_applications where user_id=app.user_id and status='approved' and category='subscription')
      into supporter_exists;
    select coalesce(max(tier),0)::smallint into prior_tier from public.va_plus_tier_awards where user_id=app.user_id;
    unlocked_tier := greatest(prior_tier,case when lifetime_donations>=250 then 5 when lifetime_donations>=100 then 4 when lifetime_donations>=50 then 3
      when lifetime_donations>=25 then 2 when lifetime_donations>=5 then 1 when supporter_exists then 1 else 0 end);
    for tier_to_award in 1..unlocked_tier loop
      award_xp := case tier_to_award when 1 then 50 when 2 then 125 when 3 then 250 when 4 then 500 else 1250 end;
      award_coins := case tier_to_award when 1 then 100 when 2 then 250 when 3 then 500 when 4 then 1000 else 10000 end;
      inserted_tier := null;
      insert into public.va_plus_tier_awards(user_id,tier,xp_amount,coin_amount)
        values(app.user_id,tier_to_award,award_xp,award_coins)
        on conflict(user_id,tier) do nothing returning tier into inserted_tier;
      if inserted_tier is not null then
        if tier_to_award=3 then
          insert into public.store_purchases(user_id,item_id,price_coins) values(app.user_id,'crimson-frame',0) on conflict(user_id,item_id) do nothing;
        elsif tier_to_award=4 then
          insert into public.store_purchases(user_id,item_id,price_coins) values(app.user_id,'neon-banner',0) on conflict(user_id,item_id) do nothing;
        elsif tier_to_award=5 then
          insert into public.store_purchases(user_id,item_id,price_coins) values(app.user_id,'legendary-effect',0) on conflict(user_id,item_id) do nothing;
        end if;
        insert into public.xp_wallets(user_id,lifetime_xp,spendable_xp,va_coins,updated_at)
          values(app.user_id,award_xp,award_xp,award_coins,now())
          on conflict(user_id) do update set
            lifetime_xp=public.xp_wallets.lifetime_xp+excluded.lifetime_xp,
            spendable_xp=public.xp_wallets.spendable_xp+excluded.spendable_xp,
            va_coins=public.xp_wallets.va_coins+excluded.va_coins,
            updated_at=now();
        insert into public.xp_ledger(user_id,amount,source,reference_id)
          values(app.user_id,award_xp,'va_plus_tier','tier-'||tier_to_award::text)
          on conflict(user_id,source,reference_id) do nothing;
        insert into public.store_coin_ledger(user_id,amount,source,reference_id)
          values(app.user_id,award_coins,'va_plus_tier','tier-'||tier_to_award::text)
          on conflict(user_id,source,reference_id) do nothing;
      end if;
    end loop;
  end if;
  insert into public.notifications(user_id,kind,title,body,target_url) values(
    app.user_id,case when p_approve then 'support_approved' else 'support_denied' end,
    case when p_approve then 'Support request verified' else 'Support request declined' end,
    case when app.category='subscription' and p_approve
      then 'Premium access is active until '||entitlement_end::date::text||'. Tier 1 supporter rewards have been credited if they were not already claimed.'
      when app.category='donation' and p_approve
      then 'Your verified donation has been added to your lifetime VA Plus tier progress. Newly unlocked tier bonuses have been credited.'
      else 'Your support request has been reviewed by staff.' end,
    '#premium');
  return entitlement_end;
end;
$function$;
