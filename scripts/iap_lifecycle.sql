-- DOC-DEPS: scripts/iap_subscription_owners.sql -> scripts/user_account_state_schema.sql -> api/README.md
-- Run as the migration owner after both prerequisite schemas. No raw JWS or payment details.
begin;
create table if not exists public.iap_events (
  environment text not null,
  uuid text not null,
  original_id text not null,
  kind text not null,
  signed_ms bigint not null,
  primary key (environment, uuid),
  foreign key (environment, original_id) references public.iap_subscription_owners on delete cascade
);
create table if not exists public.iap_latest (
  environment text not null,
  original_id text not null,
  transaction_id text not null,
  product text not null,
  purchased_ms bigint not null,
  signed_ms bigint not null,
  expires timestamptz,
  kind text not null,
  auto_renew boolean,
  primary key (environment, original_id),
  foreign key (environment, original_id) references public.iap_subscription_owners on delete cascade
);
alter table public.iap_events enable row level security;
alter table public.iap_latest enable row level security;
revoke all on public.iap_events, public.iap_latest from public, anon, authenticated, service_role;
grant select on public.iap_events, public.iap_latest to service_role;

-- Each chain advances by purchase time, then Apple's signing time. An on-device restore
-- cannot undo a refund or remove a grace period already reported for that transaction.
create or replace function public.record_iap_event(e jsonb) returns text
language plpgsql security invoker set search_path = '' as $$
begin
  if e->>'uuid' is not null then
    insert into public.iap_events values
      (e->>'environment',e->>'uuid',e->>'original_id',e->>'type',(e->>'signed')::bigint)
      on conflict do nothing;
    if not found then return 'duplicate'; end if;
  end if;
  insert into public.iap_latest as old values (
    e->>'environment',e->>'original_id',e->>'transaction_id',e->>'product',
    (e->>'purchased')::bigint,(e->>'signed')::bigint,(e->>'expires')::timestamptz,
    e->>'type',(e->>'auto_renew')::integer=1)
  on conflict (environment,original_id) do update set
    transaction_id=excluded.transaction_id, product=excluded.product,
    purchased_ms=excluded.purchased_ms, signed_ms=excluded.signed_ms,
    expires=excluded.expires, kind=excluded.kind, auto_renew=coalesce(excluded.auto_renew,old.auto_renew)
  where excluded.purchased_ms > old.purchased_ms or (
    excluded.purchased_ms = old.purchased_ms and excluded.transaction_id = old.transaction_id
    and ((old.kind='LOOKUP' and excluded.kind <> 'LOOKUP') or
      (excluded.signed_ms > old.signed_ms and
        (excluded.kind <> 'LOOKUP' or old.kind='LOOKUP' or excluded.expires is null))));
  if not found then return 'stale'; end if;
  return 'applied';
end;
$$;
revoke all on function public.record_iap_event(jsonb) from public, anon, authenticated, service_role;

create or replace function public.project_iap_state(uid uuid, env text, meta jsonb, outcome text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  best public.iap_latest;
  paid boolean;
  fields jsonb;
  expiry timestamptz;
begin
  begin
    expiry := (meta->>'membership_expires_at')::timestamptz;
    if not isfinite(expiry) then expiry := null; end if;
  exception when invalid_datetime_format or datetime_field_overflow then expiry := null;
  end;
  select l.* into best from public.iap_latest l join public.iap_subscription_owners o
    using(environment,original_id) where o.user_id=uid and l.environment=env
    order by l.expires desc nulls last,l.purchased_ms desc limit 1;
  if meta->>'membership_plan'='plus' and expiry>now() and (
    (meta->>'membership_source'='stripe' and expiry >= coalesce(best.expires,'-infinity'))
    or (meta->>'membership_source'='iap' and meta->>'membership_environment' is null
        and meta->>'membership_transaction_id' is distinct from best.transaction_id
        and expiry > coalesce(best.expires,'-infinity'))) then
    return jsonb_build_object('result',outcome,'plan','plus','expiresAt',expiry);
  end if;
  paid := best.expires is not null and best.expires>now();
  fields := jsonb_build_object('membership_plan',case when paid then 'plus' else 'free' end,
    'membership_source','iap','membership_environment',env,'membership_expires_at',best.expires,
    'membership_transaction_id',best.transaction_id,'membership_original_transaction_id',best.original_id,
    'membership_product_id',best.product,'membership_updated_at',now());
  update auth.users set raw_app_meta_data=meta || fields where id=uid;
  insert into public.user_account_state(user_id,plan_snapshot,plan_source,plan_expires_at)
    values(uid,fields->>'membership_plan','iap',best.expires)
    on conflict(user_id) do update set plan_snapshot=excluded.plan_snapshot,
      plan_source='iap',plan_expires_at=excluded.plan_expires_at;
  return jsonb_build_object('result',outcome,'plan',fields->>'membership_plan','expiresAt',best.expires);
end;
$$;
revoke all on function public.project_iap_state(uuid,text,jsonb,text) from public, anon, authenticated, service_role;

-- Called after recording the verified event, while the user's Auth row is locked.
-- A live, verified sandbox entitlement can replace an expired plan or a bare
-- legacy Plus flag. Never infer expiry for a recorded grant or purchase.
create or replace function public.iap_sandbox_allowed(uid uuid, meta jsonb, testers text[])
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  expiry text := meta->>'membership_expires_at';
begin
  if not coalesce(uid::text=any(testers),false)
    or meta->>'membership_source'='stripe' or meta->>'membership_environment'='production'
    or exists(select 1 from public.iap_subscription_owners where environment='production' and user_id=uid)
    then return false; end if;
  if meta->>'membership_plan' is distinct from 'plus' or meta->>'membership_environment' is not null
    then return true; end if;
  if expiry is null then
    if meta->>'membership_source' is not null or meta->>'membership_transaction_id' is not null
      or meta->>'membership_original_transaction_id' is not null
      or meta->>'membership_product_id' is not null then return false; end if;
  else
    if expiry !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[Tt ][0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?([Zz]|[+-][0-9]{2}:?[0-9]{2})$'
      or expiry::timestamptz > now() then return false; end if;
  end if;
  return exists (
    select 1 from public.iap_latest l join public.iap_subscription_owners o using(environment,original_id)
    where o.user_id=uid and l.environment='sandbox' and l.expires>now()
  );
exception when data_exception then
  return false;
end;
$$;
revoke all on function public.iap_sandbox_allowed(uuid,jsonb,text[]) from public, anon, authenticated, service_role;

-- The signed appAccountToken permits initial binding before the device confirms the purchase.
-- A missing token can only use an existing immutable binding. Serialize all writes per account.
create or replace function public.apply_iap_event(p_event jsonb, p_testers text[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  env text := p_event->>'environment';
  orig text := p_event->>'original_id';
  token uuid := (p_event->>'token')::uuid;
  uid uuid;
  meta jsonb;
  outcome text;
begin
  select user_id into uid from public.iap_subscription_owners where environment=env and original_id=orig;
  uid := coalesce(uid,token);
  if uid is null then return '{"result":"unbound"}'; end if;
  select coalesce(raw_app_meta_data,'{}') into meta from auth.users where id=uid for update;
  if not found then return '{"result":"deleted"}'; end if;
  if (token is not null and token<>uid) or not public.claim_iap_subscription(env,orig,uid)
    then return '{"result":"conflict"}'; end if;
  outcome := public.record_iap_event(p_event);
  if env='sandbox' and not public.iap_sandbox_allowed(uid,meta,p_testers)
    then return '{"result":"isolated"}'; end if;
  if outcome='duplicate' then return '{"result":"duplicate"}'; end if;
  return public.project_iap_state(uid,env,meta,outcome);
end;
$$;
revoke all on function public.apply_iap_event(jsonb,text[]) from public, anon, authenticated;
grant execute on function public.apply_iap_event(jsonb,text[]) to service_role;
notify pgrst, 'reload schema';
commit;
