create table if not exists public.va_plus_orders (
  paypal_order_id text primary key check (char_length(paypal_order_id) between 1 and 128),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_tier smallint not null check (target_tier between 1 and 5),
  amount_pence integer not null check (amount_pence > 0),
  currency text not null default 'GBP' check (currency = 'GBP'),
  status text not null default 'created' check (status in ('created','completed')),
  capture_id text unique,
  support_application_id uuid references public.support_applications(id),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint va_plus_order_capture_state check (
    (status='created' and capture_id is null and support_application_id is null and completed_at is null)
    or (status='completed' and capture_id is not null and support_application_id is not null and completed_at is not null)
  )
);
alter table public.va_plus_orders enable row level security;
revoke all on table public.va_plus_orders from public, anon, authenticated;
grant select, insert, update on table public.va_plus_orders to service_role;
create index if not exists va_plus_orders_user_created_idx on public.va_plus_orders(user_id,created_at desc);

create or replace function public.fulfill_va_plus_tier_order(
  p_order_id text,
  p_capture_id text,
  p_user_id uuid,
  p_target_tier smallint,
  p_amount_pence integer,
  p_currency text,
  p_custom_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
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
begin
  if p_order_id is null or p_capture_id is null or p_user_id is null or p_custom_id <> p_user_id::text
     or p_currency <> 'GBP' or p_amount_pence <= 0 then
    raise exception 'Invalid VA Plus payment reference';
  end if;

  perform 1 from auth.users where id=p_user_id for update;
  if not found then raise exception 'Player account not found'; end if;

  select * into order_row from public.va_plus_orders
  where paypal_order_id=p_order_id and user_id=p_user_id
  for update;
  if not found then raise exception 'VA Plus payment order not found'; end if;

  if order_row.status='completed' then
    return jsonb_build_object(
      'already_fulfilled',true,
      'tier',order_row.target_tier,
      'amount_pence',order_row.amount_pence,
      'coins_awarded',0,
      'xp_awarded',0
    );
  end if;

  if order_row.target_tier<>p_target_tier
     or order_row.amount_pence<>p_amount_pence
     or order_row.currency<>p_currency then
    raise exception 'Payment does not match the VA Plus order';
  end if;

  insert into public.support_applications(
    user_id,category,provider,plan_key,external_reference,status,reviewed_at,donation_amount_gbp
  ) values(
    p_user_id,'donation','PayPal verified checkout','VA Plus Tier '||p_target_tier::text,
    p_capture_id,'approved',now(),(p_amount_pence::numeric/100)
  ) returning id into app_id;

  select coalesce(sum(donation_amount_gbp),0)::numeric(12,2)
    into lifetime_donations
  from public.support_applications
  where user_id=p_user_id and status='approved' and category='donation';

  unlocked_tier:=case
    when lifetime_donations>=250 then 5
    when lifetime_donations>=100 then 4
    when lifetime_donations>=50 then 3
    when lifetime_donations>=25 then 2
    else 1
  end;

  for tier_to_award in 1..unlocked_tier loop
    award_xp:=case tier_to_award when 1 then 50 when 2 then 125 when 3 then 250 when 4 then 500 else 1250 end;
    award_coins:=case tier_to_award when 1 then 100 when 2 then 250 when 3 then 500 when 4 then 1000 else 2500 end;
    inserted_tier:=null;
    insert into public.va_plus_tier_awards(user_id,tier,xp_amount,coin_amount)
      values(p_user_id,tier_to_award,award_xp,award_coins)
      on conflict(user_id,tier) do nothing returning tier into inserted_tier;
    if inserted_tier is not null then
      insert into public.xp_wallets(user_id,lifetime_xp,spendable_xp,va_coins,updated_at)
        values(p_user_id,award_xp,award_xp,award_coins,now())
        on conflict(user_id) do update set
          lifetime_xp=public.xp_wallets.lifetime_xp+excluded.lifetime_xp,
          spendable_xp=public.xp_wallets.spendable_xp+excluded.spendable_xp,
          va_coins=public.xp_wallets.va_coins+excluded.va_coins,
          updated_at=now();
      insert into public.xp_ledger(user_id,amount,source,reference_id)
        values(p_user_id,award_xp,'va_plus_tier','tier-'||tier_to_award::text)
        on conflict(user_id,source,reference_id) do nothing;
      insert into public.store_coin_ledger(user_id,amount,source,reference_id)
        values(p_user_id,award_coins,'va_plus_tier','tier-'||tier_to_award::text)
        on conflict(user_id,source,reference_id) do nothing;
      total_xp:=total_xp+award_xp;
      total_coins:=total_coins+award_coins;
    end if;
  end loop;

  insert into public.notifications(user_id,kind,title,body,target_url)
    values(p_user_id,'support_approved','VA Plus tier unlocked',
      'Your PayPal payment is confirmed. Your VA Plus tier and its one-time VA Coins and XP rewards have been added.',
      '#premium');

  update public.va_plus_orders set status='completed',capture_id=p_capture_id,
    support_application_id=app_id,completed_at=now()
  where paypal_order_id=p_order_id;

  return jsonb_build_object(
    'already_fulfilled',false,
    'tier',unlocked_tier,
    'amount_pence',p_amount_pence,
    'coins_awarded',total_coins,
    'xp_awarded',total_xp
  );
end;
$function$;

revoke all on function public.fulfill_va_plus_tier_order(text,text,uuid,smallint,integer,text,text) from public,anon,authenticated;
grant execute on function public.fulfill_va_plus_tier_order(text,text,uuid,smallint,integer,text,text) to service_role;
