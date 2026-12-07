create or replace function public.public_member_donator_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $function$
  select p.id
  from public.profiles p
  where (select auth.uid()) is not null
    and p.is_public is true
    and exists (
      select 1
      from public.support_applications sa
      where sa.user_id = p.id
        and sa.category = 'donation'
        and sa.status = 'approved'
    )
  order by p.created_at desc;
$function$;

revoke all on function public.public_member_donator_ids() from public;
revoke all on function public.public_member_donator_ids() from anon;
grant execute on function public.public_member_donator_ids() to authenticated;
