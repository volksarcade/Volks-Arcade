create table if not exists public.va_plus_badges (
  user_id uuid primary key references auth.users(id) on delete cascade,
  awarded_at timestamptz not null default now()
);

alter table public.va_plus_badges enable row level security;
revoke all on public.va_plus_badges from anon, authenticated;
grant select (user_id) on public.va_plus_badges to authenticated;

drop policy if exists va_plus_badges_read_public_profiles on public.va_plus_badges;
create policy va_plus_badges_read_public_profiles
on public.va_plus_badges
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = va_plus_badges.user_id and p.is_public is true
  )
);

create or replace function public.sync_public_va_plus_badge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  affected_users uuid[];
  target_user uuid;
begin
  if tg_table_name = 'support_applications' then
    if tg_op = 'DELETE' then
      affected_users := array[old.user_id];
    else
      affected_users := array[new.user_id];
      if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
        affected_users := array_append(affected_users, old.user_id);
      end if;
    end if;
  else
    if tg_op = 'DELETE' then
      affected_users := array[old.id];
    else
      affected_users := array[new.id];
    end if;
  end if;

  foreach target_user in array affected_users loop
    if exists (
      select 1
      from public.profiles p
      where p.id = target_user
        and p.is_public is true
        and exists (
          select 1
          from public.support_applications sa
          where sa.user_id = target_user
            and sa.category in ('subscription', 'donation')
            and sa.status = 'approved'
        )
    ) then
      insert into public.va_plus_badges(user_id)
      values (target_user)
      on conflict (user_id) do nothing;
    else
      delete from public.va_plus_badges where user_id = target_user;
    end if;
  end loop;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$function$;

revoke all on function public.sync_public_va_plus_badge() from public, anon, authenticated;

drop trigger if exists sync_va_plus_badge_from_support on public.support_applications;
create trigger sync_va_plus_badge_from_support
after insert or update of status, category, user_id or delete on public.support_applications
for each row execute function public.sync_public_va_plus_badge();

drop trigger if exists sync_va_plus_badge_from_profile on public.profiles;
create trigger sync_va_plus_badge_from_profile
after insert or update of is_public or delete on public.profiles
for each row execute function public.sync_public_va_plus_badge();

insert into public.va_plus_badges(user_id)
select distinct p.id
from public.profiles p
join public.support_applications sa on sa.user_id = p.id
where p.is_public is true
  and sa.category in ('subscription', 'donation')
  and sa.status = 'approved'
on conflict (user_id) do nothing;

create or replace function public.public_member_va_plus_ids()
returns setof uuid
language sql
stable
security invoker
set search_path = ''
as $function$
  select badge.user_id
  from public.va_plus_badges badge
  order by badge.awarded_at;
$function$;

revoke all on function public.public_member_va_plus_ids() from public;
revoke all on function public.public_member_va_plus_ids() from anon;
grant execute on function public.public_member_va_plus_ids() to authenticated;
