-- DOC-DEPS: api/README.md -> docs/MEMBERSHIP_SPEC.md
-- Install before deploying subscription.ts. Only the verified backend may claim ownership.
begin;
create table if not exists public.iap_subscription_owners (
  environment text not null check (environment in ('production', 'sandbox')),
  original_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (environment, original_id)
);
alter table public.iap_subscription_owners enable row level security;
revoke all on public.iap_subscription_owners from public, anon, authenticated;
grant select, insert on public.iap_subscription_owners to service_role;

create or replace function public.claim_iap_subscription(
  p_environment text, p_original_id text, p_user_id uuid
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.iap_subscription_owners(environment, original_id, user_id)
    values (p_environment, p_original_id, p_user_id)
    on conflict (environment, original_id) do nothing;
  return exists (
    select 1 from public.iap_subscription_owners
    where environment = p_environment and original_id = p_original_id and user_id = p_user_id
  );
end;
$$;
revoke all on function public.claim_iap_subscription(text, text, uuid) from public, anon, authenticated;
grant execute on function public.claim_iap_subscription(text, text, uuid) to service_role;
notify pgrst, 'reload schema';
commit;
