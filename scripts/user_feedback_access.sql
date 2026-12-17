-- DOC-DEPS: docs/SEEDAY_B_CODE_AUDIT.md -> docs/SUPABASE_PERSISTENCE_INVENTORY.md
-- Inspect existing constraints, grants and API compatibility in staging before applying.
-- Older dashboards that read this table directly must be upgraded first.
begin;
create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null default '',
  subject text not null,
  issue_type text not null,
  description text not null,
  created_at timestamptz not null default now()
);
alter table public.user_feedback enable row level security;
revoke all privileges on table public.user_feedback from public, anon, authenticated;
grant insert (user_id, email, subject, issue_type, description) on public.user_feedback to authenticated;
grant select, delete on public.user_feedback to service_role;

-- Existing permissive policies must not allow client reads or changes to saved reports.
drop policy if exists feedback_client_read_block on public.user_feedback;
create policy feedback_client_read_block on public.user_feedback
  as restrictive for select to anon, authenticated using (false);
drop policy if exists feedback_client_update_block on public.user_feedback;
create policy feedback_client_update_block on public.user_feedback
  as restrictive for update to anon, authenticated using (false) with check (false);
drop policy if exists feedback_client_delete_block on public.user_feedback;
create policy feedback_client_delete_block on public.user_feedback
  as restrictive for delete to anon, authenticated using (false);
drop policy if exists feedback_owner_boundary on public.user_feedback;
create policy feedback_owner_boundary on public.user_feedback
  as restrictive for insert to anon, authenticated with check (auth.uid() = user_id);
drop policy if exists feedback_submit_own on public.user_feedback;
create policy feedback_submit_own on public.user_feedback
  for insert to authenticated with check (auth.uid() = user_id);
commit;
