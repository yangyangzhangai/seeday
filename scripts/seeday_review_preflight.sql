-- DOC-DEPS: docs/SEEDAY_B_CODE_AUDIT.md -> docs/SUPABASE_PERSISTENCE_INVENTORY.md
-- Read-only inventory for an authorized Supabase operator. No user data in results.
begin transaction read only;
set local statement_timeout = '15s';

select id, public, file_size_limit from storage.buckets where id = 'seeday-images';
select n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where (n.nspname = 'public' and c.relname in
  ('iap_subscription_owners','iap_events','iap_latest','user_account_state','live_input_events','user_feedback'))
  or (n.nspname = 'storage' and c.relname = 'objects');

select schemaname, tablename, policyname, permissive, cmd, roles
from pg_policies where (schemaname = 'storage' and tablename = 'objects')
  or (schemaname = 'public' and tablename in
  ('iap_subscription_owners','iap_events','iap_latest','user_account_state','live_input_events','user_feedback'))
order by schemaname, tablename, policyname;

select table_name, column_name, is_nullable, data_type from information_schema.columns
where table_schema = 'public' and table_name in ('user_account_state','live_input_events','user_feedback')
order by table_name, ordinal_position;

select conrelid::regclass as relation, conname, contype, convalidated
from pg_constraint where conrelid in (to_regclass('public.user_feedback'),
  to_regclass('public.live_input_events'), to_regclass('public.iap_subscription_owners'));

select r.rolname, p.oid is not null as rpc_exists,
  has_function_privilege(r.oid, p.oid, 'EXECUTE') as can_execute
from pg_roles r left join pg_proc p on p.oid = to_regprocedure('public.claim_iap_subscription(text,text,uuid)')
where r.rolname in ('anon','authenticated','service_role');

select r.rolname, p.oid is not null as rpc_exists,
  has_function_privilege(r.oid, p.oid, 'EXECUTE') as can_execute
from pg_roles r left join pg_proc p on p.oid = to_regprocedure('public.apply_iap_event(jsonb,text[])')
where r.rolname in ('anon','authenticated','service_role');

-- Effective table and column privileges for the feedback form and the staff dashboard.
select r.rolname, has_any_column_privilege(r.oid, c.oid, 'SELECT') as can_read,
  has_any_column_privilege(r.oid, c.oid, 'INSERT') as can_insert,
  has_any_column_privilege(r.oid, c.oid, 'UPDATE') as can_update,
  has_table_privilege(r.oid, c.oid, 'DELETE') as can_delete
from pg_roles r left join pg_class c on c.oid = to_regclass('public.user_feedback')
where r.rolname in ('anon','authenticated','service_role');

select count(*) filter (where raw_user_meta_data ? 'pending_deletion_at') as legacy_delete_markers,
  count(*) filter (where raw_app_meta_data ->> 'membership_plan' = 'plus'
    and nullif(raw_app_meta_data ->> 'membership_expires_at','') is null) as plus_missing_expiry
from auth.users;

-- Only after confirming the legacy table and columns above exist:
-- select count(*) from public.live_input_events where raw_input is not null
--   or extracted_mood is not null or message_id is not null or session_id is not null;
rollback;
