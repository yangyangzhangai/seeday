-- Unified account lifecycle state for onboarding, plan snapshot, and deletion intent.
-- Run after user_profiles/user_login_days migrations.

begin;

create table if not exists public.user_account_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  account_status text not null default 'active',
  onboarding_status text not null default 'required',
  onboarding_completed_at timestamptz,
  onboarding_version text,
  onboarding_last_step integer,
  onboarding_started_at timestamptz,
  onboarding_updated_at timestamptz,
  onboarding_reentry_allowed boolean not null default false,
  plan_snapshot text not null default 'free',
  plan_source text,
  plan_expires_at timestamptz,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  deletion_status text not null default 'none',
  deletion_requested_at timestamptz,
  deletion_effective_at timestamptz,
  ai_consent_status text not null default 'unknown',
  ai_consent_version text,
  ai_consent_granted_at timestamptz,
  ai_consent_updated_at timestamptz,
  ai_consent_withdrawn_at timestamptz,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_account_state enable row level security;

alter table public.user_account_state add column if not exists ai_consent_status text not null default 'unknown';
alter table public.user_account_state add column if not exists ai_consent_version text;
alter table public.user_account_state add column if not exists ai_consent_granted_at timestamptz;
alter table public.user_account_state add column if not exists ai_consent_updated_at timestamptz;
alter table public.user_account_state add column if not exists ai_consent_withdrawn_at timestamptz;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop policy if exists "user_account_state_select_own" on public.user_account_state;
drop policy if exists "user_account_state_insert_own" on public.user_account_state;
drop policy if exists "user_account_state_update_own" on public.user_account_state;
drop policy if exists "user_account_state_delete_own" on public.user_account_state;

create policy "user_account_state_select_own"
  on public.user_account_state
  for select
  using (auth.uid() = user_id);

create policy "user_account_state_insert_own"
  on public.user_account_state
  for insert
  with check (auth.uid() = user_id);

create policy "user_account_state_update_own"
  on public.user_account_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_account_state_delete_own"
  on public.user_account_state
  for delete
  using (auth.uid() = user_id);

drop trigger if exists set_user_account_state_updated_at on public.user_account_state;
create trigger set_user_account_state_updated_at
  before update on public.user_account_state
  for each row
  execute function public.set_updated_at();

-- A malformed legacy timestamp must neither stop the migration nor grant access.
-- Use a session-local helper so this is compatible with PostgreSQL versions before 16.
create or replace function pg_temp.seeday_membership_time(value text)
returns timestamptz language plpgsql strict as $$
begin
  if value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[Tt ][0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?([Zz]|[+-][0-9]{2}:?[0-9]{2})$' then
    return null;
  end if;
  return value::timestamptz;
exception when data_exception then
  return null;
end;
$$;

insert into public.user_account_state (
  user_id,
  account_status,
  onboarding_status,
  onboarding_completed_at,
  onboarding_version,
  onboarding_reentry_allowed,
  plan_snapshot,
  plan_source,
  plan_expires_at,
  trial_started_at,
  trial_ends_at,
  deletion_status,
  created_at,
  updated_at
)
select
  u.id,
  'active' as account_status,
  case
    when coalesce((up.profile ->> 'onboardingCompleted')::boolean, false) = true then 'completed'
    when u.created_at >= now() - interval '72 hours' then 'required'
    else 'completed'
  end as onboarding_status,
  case
    when coalesce((up.profile ->> 'onboardingCompleted')::boolean, false) = true then coalesce(up.updated_at, now())
    else null
  end as onboarding_completed_at,
  case
    when coalesce((up.profile ->> 'onboardingCompleted')::boolean, false) = true then 'legacy_profile'
    when u.created_at >= now() - interval '72 hours' then 'v2_route_flow'
    else 'legacy_assumed_completed'
  end as onboarding_version,
  false as onboarding_reentry_allowed,
  case when state.paid or state.trial then 'plus' else 'free' end as plan_snapshot,
  case when state.paid then 'legacy_metadata' when state.trial then 'trial' else 'default_free' end as plan_source,
  case when state.paid then dates.expiry when state.trial then dates.started + interval '7 days' end as plan_expires_at,
  dates.started as trial_started_at,
  dates.started + interval '7 days' as trial_ends_at,
  'none' as deletion_status,
  now(),
  now()
from auth.users u
left join public.user_profiles up on up.user_id = u.id
cross join lateral (
  select pg_temp.seeday_membership_time(u.raw_app_meta_data ->> 'membership_expires_at') as expiry,
         pg_temp.seeday_membership_time(u.raw_app_meta_data ->> 'trial_started_at') as started
) dates
cross join lateral (
  select (u.raw_app_meta_data ->> 'membership_plan' = 'plus' and dates.expiry > now()) as paid,
         (dates.started <= now() and dates.started > now() - interval '7 days') as trial
) state
where true
on conflict (user_id) do nothing;

drop function pg_temp.seeday_membership_time(text);
notify pgrst, 'reload schema';

commit;
