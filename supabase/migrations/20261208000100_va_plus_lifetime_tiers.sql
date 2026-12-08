alter table public.support_applications
  add column if not exists donation_amount_gbp numeric(10,2)
  check (donation_amount_gbp is null or donation_amount_gbp >= 0);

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

  insert into public.notifications(user_id, kind, title, body, target_url)
  values(
    app.user_id,
    case when p_approve then 'support_approved' else 'support_denied' end,
    case when p_approve then 'Support request verified' else 'Support request declined' end,
    case when app.category = 'subscription' and p_approve
      then 'Premium access is active until ' || entitlement_end::date::text || '.'
      when app.category = 'donation' and p_approve
      then 'Your verified donation has been added to your lifetime VA Plus tier progress.'
      else 'Your support request has been reviewed by staff.' end,
    '#premium'
  );

  return entitlement_end;
end;
$function$;

revoke all on function public.review_support_application(uuid, boolean, integer, numeric) from public;
revoke all on function public.review_support_application(uuid, boolean, integer, numeric) from anon;
grant execute on function public.review_support_application(uuid, boolean, integer, numeric) to authenticated;
