-- The RLS policy limits visible rows to donors with public profiles.
-- Table-level SELECT is required for the invoker RPC; RLS still filters every row.
grant select on public.donator_badges to authenticated;
