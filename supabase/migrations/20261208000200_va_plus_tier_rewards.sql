create table if not exists public.va_plus_tier_awards (
  user_id uuid not null references auth.users(id) on delete cascade,
  tier smallint not null check (tier between 1 and 5),
  xp_amount bigint not null check (xp_amount >= 0),
  coin_amount bigint not null check (coin_amount >= 0),
  awarded_at timestamptz not null default now(),
  primary key (user_id, tier)
);

alter table public.va_plus_tier_awards enable row level security;
revoke all on table public.va_plus_tier_awards from public, anon, authenticated;

create or replace function public.review_support_application(
  p_application_id uuid,
  p_approve boolean,
  p_duration_months integer,
  p_donation_amount_gbp numeric
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $function$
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
begin
  if (select auth.uid()) is null or not public.is_staff_for('review-premium') then
    raise exception 'Not authorized';
  end if;

  select * into app
  from public.support_applications
  where id = p_application_id and status = 'pending'
  for update;

  if not found then
    raise exception 'Support request is not pending';
  end if;

  if p_approve and app.category = 'subscription' then
    if p_duration_months < 1 or p_duration_months > 24 then
      raise exception 'Subscription duration must be between 1 and 24 months';
    end if;
    entitlement_end := now() + pg_catalog.make_interval(months => p_duration_months);
    insert into public.entitlements(user_id, entitlement_key, source, starts_at, ends_at, external_reference)
    values(app.user_id, 'premium', 'support_application', now(), entitlement_end, app.id::text);
  elsif p_approve and app.category = 'donation' then
    verified_amount := round(coalesce(p_donation_amount_gbp, app.donation_amount_gbp), 2);
    if verified_amount is null or verified_amount <= 0 then
      raise exception 'Enter the verified donation amount in GBP before approving';
    end if;
  end if;

  update public.support_applications
  set status = case when p_approve then 'approved' else 'denied' end,
      donation_amount_gbp = case when app.category = 'donation' and p_approve then verified_amount else donation_amount_gbp end,
      reviewed_by = (select auth.uid()),
      reviewed_at = now()
  where id = app.id;

  if p_approve then
    select coalesce(sum(donation_amount_gbp), 0)::numeric(12,2)
      into lifetime_donations
    from public.support_applications
    where user_id = app.user_id
      and status = 'approved'
      and category = 'donation';

    select exists (
      select 1
      from public.support_applications
      where user_id = app.user_id
        and status = 'approved'
        and category in ('subscription', 'donation')
    ) into supporter_exists;

    unlocked_tier := case
      when lifetime_donations >= 250 then 5
      when lifetime_donations >= 100 then 4
      when lifetime_donations >= 50 then 3
      when lifetime_donations >= 25 then 2
      when supporter_exists then 1
      else 0
    end;

    for tier_to_award in 1..unlocked_tier loop
      award_xp := case tier_to_award
        when 1 then 50
        when 2 then 125
        when 3 then 250
        when 4 then 500
        else 1250
      end;
      award_coins := case tier_to_award
        when 1 then 100
        when 2 then 250
        when 3 then 500
        when 4 then 1000
        else 2500
      end;

      inserted_tier := null;
      insert into public.va_plus_tier_awards(user_id, tier, xp_amount, coin_amount)
      values(app.user_id, tier_to_award, award_xp, award_coins)
      on conflict (user_id, tier) do nothing
      returning tier into inserted_tier;

      if inserted_tier is not null then
        insert into public.xp_wallets(user_id, lifetime_xp, spendable_xp, va_coins, updated_at)
        values(app.user_id, award_xp, award_xp, award_coins, now())
        on conflict (user_id) do update
        set lifetime_xp = public.xp_wallets.lifetime_xp + excluded.lifetime_xp,
            spendable_xp = public.xp_wallets.spendable_xp + excluded.spendable_xp,
            va_coins = public.xp_wallets.va_coins + excluded.va_coins,
            updated_at = now();

        insert into public.xp_ledger(user_id, amount, source, reference_id)
        values(app.user_id, award_xp, 'va_plus_tier', 'tier-' || tier_to_award::text)
        on conflict (user_id, source, reference_id) do nothing;

        insert into public.store_coin_ledger(user_id, amount, source, reference_id)
        values(app.user_id, award_coins, 'va_plus_tier', 'tier-' || tier_to_award::text)
        on conflict (user_id, source, reference_id) do nothing;
      end if;
    end loop;
  end if;

  insert into public.notifications(user_id, kind, title, body, target_url)
  values(
    app.user_id,
    case when p_approve then 'support_approved' else 'support_denied' end,
    case when p_approve then 'Support request verified' else 'Support request declined' end,
    case when app.category = 'subscription' and p_approve
      then 'Premium access is active until ' || entitlement_end::date::text || '. Tier 1 supporter rewards have been credited if they were not already claimed.'
      when app.category = 'donation' and p_approve
      then 'Your verified donation has been added to your lifetime VA Plus tier progress. Newly unlocked tier bonuses have been credited.'
      else 'Your support request has been reviewed by staff.' end,
    '#premium'
  );

  return entitlement_end;
end;
$function$;

revoke all on function public.review_support_application(uuid, boolean, integer, numeric) from public;
revoke all on function public.review_support_application(uuid, boolean, integer, numeric) from anon;
grant execute on function public.review_support_application(uuid, boolean, integer, numeric) to authenticated;
