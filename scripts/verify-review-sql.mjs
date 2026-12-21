// DOC-DEPS: docs/SEEDAY_B_CODE_AUDIT.md -> docs/SUPABASE_PERSISTENCE_INVENTORY.md
// No remote database connection. Run with the isolated PGlite install documented in the audit.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const requireTest = createRequire(new URL('../node_modules/.cache/seeday-sql-check-1217/package.json', import.meta.url));
const { PGlite } = requireTest('@electric-sql/pglite');
const db = new PGlite();
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const c = '00000000-0000-4000-8000-000000000003';
const d = '00000000-0000-4000-8000-000000000004';
let checks = 0;

async function migration(name) {
  const sql = await readFile(new URL(name + '.sql', import.meta.url), 'utf8');
  await db.exec(sql);
}

async function scalar(sql, expected) {
  const { rows } = await db.query(sql);
  assert.equal(rows.length, 1, sql);
  assert.equal(Object.values(rows[0])[0], expected, sql);
  checks++;
}

async function denied(sql, code = '42501') {
  await assert.rejects(db.query(sql), { code });
  checks++;
}

async function role(name, id = '') {
  await db.exec('reset role');
  await db.query("select set_config('seeday.test_user', $1, false)", [id]);
  await db.exec('set role ' + name);
}

async function fixtures() {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create schema storage;
    grant usage on schema auth, storage, public to anon, authenticated, service_role;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('seeday.test_user',true),'')::uuid $$;
    create table auth.users (id uuid primary key, created_at timestamptz default now(),
      raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}');
    create table public.user_profiles (user_id uuid, profile jsonb, updated_at timestamptz);
    create table storage.buckets (id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    create function storage.foldername(text) returns text[] language sql immutable as
      $$ select (string_to_array($1, '/'))[1:array_length(string_to_array($1, '/'),1)-1] $$;
    alter table storage.objects enable row level security;
    grant select,insert,update,delete on storage.objects to authenticated, anon;
    insert into storage.buckets(id,public) values ('seeday-images', true);
    create policy old_public_policy on storage.objects for select using (true);
    insert into auth.users(id,raw_app_meta_data) values
      ('${a}',jsonb_build_object('membership_plan','plus','membership_expires_at',now()+interval '3 days')),
      ('${b}',jsonb_build_object('trial_started_at',now()-interval '1 day')),
      ('${c}','{"membership_plan":"plus","membership_expires_at":"invalid"}'),
      ('${d}','{"membership_plan":"plus","membership_expires_at":"2099-13-45T14:25:20Z","trial_started_at":"infinity"}');
  `);
}

async function install() {
  await migration('seeday_review_preflight');
  for (let pass = 0; pass < 2; pass++) {
    await migration('iap_subscription_owners');
    await migration('user_feedback_access');
    await migration('live_input_telemetry_schema');
    await migration('setup_seeday_images_storage');
    await migration('user_account_state_schema');
    await migration('iap_lifecycle');
    if (!pass) await db.query("update user_account_state set ai_consent_status='withdrawn' where user_id=$1", [a]);
  }
  await migration('seeday_review_preflight');
  await db.exec('grant select,insert,update on user_account_state,live_input_events to authenticated');
}

async function accounts() {
  await scalar("select plan_snapshot from user_account_state where user_id='" + a + "'", 'plus');
  await scalar("select plan_source from user_account_state where user_id='" + b + "'", 'trial');
  await scalar("select plan_snapshot from user_account_state where user_id='" + c + "'", 'free');
  await scalar("select plan_snapshot from user_account_state where user_id='" + d + "'", 'free');
  await scalar("select ai_consent_status from user_account_state where user_id='" + a + "'", 'withdrawn');
  await role('authenticated', a);
  await scalar('select count(*)::int from user_account_state', 1);
  const metrics = "insert into live_input_events(user_id,event_type,raw_input) values ('" + a + "','classification',";
  await db.query(metrics + 'null)');
  await denied(metrics + "'synthetic')", '23514');
  await role('authenticated', b);
  await scalar('select count(*)::int from live_input_events', 0);
}

async function photos() {
  await db.exec('reset role');
  await scalar("select public from storage.buckets where id='seeday-images'", false);
  await role('authenticated', a);
  const photo = "insert into storage.objects values ('seeday-images','" + a + "/chat/photo.jpg')";
  await db.query(photo);
  await scalar('select count(*)::int from storage.objects', 1);
  await role('authenticated', b);
  await scalar('select count(*)::int from storage.objects', 0);
  await denied(photo);
  await scalar('with removed as (delete from storage.objects returning 1) select count(*)::int from removed', 0);
  await role('anon');
  await scalar('select count(*)::int from storage.objects', 0);
}

async function feedback() {
  const submit = "insert into user_feedback(user_id,email,subject,issue_type,description) values ('"
    + a + "','','report','feedback_type_ai','[diary/test] sample')";
  await role('anon');
  await denied(submit);
  await role('authenticated', a);
  await db.query(submit);
  await denied('select email from user_feedback');
  await role('authenticated', b);
  await denied(submit);
  await denied('select description from user_feedback');
  await role('service_role');
  await scalar('select count(*)::int from user_feedback', 1);
}

async function lifecycle() {
  const user = '00000000-0000-4000-8000-000000000005';
  await db.exec("reset role; insert into auth.users(id) values ('" + user + "')");
  const tx = { environment: 'sandbox', original_id: 'chain', transaction_id: 'first', token: user,
    product: 'month', type: 'SUBSCRIBED', signed: 1, purchased: 1, uuid: 'one', expires: '2099-01-01' };
  const call = (event, field = 'result', testers = [user]) =>
    "select apply_iap_event('" + JSON.stringify(event) + "',array[" +
    testers.map(id => "'" + id + "'").join(',') + "]::text[])->>'" + field + "'";
  await role('authenticated', user);
  await denied(call(tx));
  await denied("select public.iap_sandbox_allowed(auth.uid(),'{}','{}')");
  await denied('select * from iap_latest');
  await denied("select record_iap_event('{}')");
  await role('service_role');
  await scalar(call(tx, 'result', []), 'isolated');
  await scalar(call({ ...tx, uuid: 'two', signed: 2 }, 'plan'), 'plus');
  tx.environment = 'production';
  await scalar(call(tx), 'applied');
  await scalar(call(tx), 'duplicate');
  await scalar(call({ ...tx, token: b }), 'conflict');
  await scalar(call({ ...tx, token: undefined, original_id: 'missing' }), 'unbound');
  const renewal = { ...tx, purchased: 3, signed: 3, transaction_id: 'second', uuid: 'three', type: 'DID_RENEW' };
  await scalar(call(renewal), 'applied');
  const refund = { ...tx, signed: 4, expires: null, type: 'REFUND', uuid: 'four' };
  await scalar(call(refund), 'stale');
  await scalar(call({ ...renewal, signed: 5, type: 'DID_FAIL_TO_RENEW', expires: '2099-02-01', uuid: 'five' }, 'plan'), 'plus');
  await scalar(call({ ...renewal, signed: 6, type: 'LOOKUP', uuid: undefined }), 'stale');
  await scalar(call({ ...renewal, signed: 7, expires: null, type: 'GRACE_PERIOD_EXPIRED', uuid: 'seven' }, 'plan'), 'free');
  await scalar(call({ ...renewal, signed: 8, uuid: 'eight' }, 'plan'), 'plus');
  await scalar(call({ ...renewal, signed: 9, expires: null, type: 'REFUND', uuid: 'nine' }, 'plan'), 'free');
  await scalar(call({ ...renewal, signed: 10, type: 'LOOKUP', uuid: undefined }, 'plan'), 'free');
  await scalar(call({ ...renewal, environment: 'sandbox', signed: 11, uuid: 'eleven' }), 'isolated');
  await db.exec('reset role');
  await scalar("select raw_app_meta_data->>'membership_plan' from auth.users where id='" + user + "'", 'free');
  await scalar("select plan_snapshot from user_account_state where user_id='" + user + "'", 'free');
  await db.query('delete from auth.users where id=$1', [user]);
  await scalar('select count(*)::int from iap_events', 0);
  await scalar('select count(*)::int from iap_latest', 0);
}

async function legacySandbox() {
  const user = '00000000-0000-4000-8000-000000000006';
  const expired = { membership_plan: 'plus', membership_source: 'iap', membership_expires_at: '2020-05-28T19:40:59.659Z' };
  const tx = { environment: 'sandbox', original_id: 'legacy', transaction_id: 'new', token: user,
    product: 'month', type: 'LOOKUP', signed: 1, purchased: 1, expires: '2099-01-01' };
  await db.query('insert into auth.users(id,raw_app_meta_data) values ($1,$2)', [user, expired]);
  const lookup = async (event, expected, testers = [user]) => {
    await role('service_role');
    const { rows } = await db.query('select apply_iap_event($1,$2) as response', [event, testers]);
    assert.equal(rows[0].response.result, expected);
    checks++;
    await db.exec('reset role');
  };
  await lookup({ ...tx, token: null }, 'unbound');
  await lookup({ ...tx, expires: '2020-06-01T00:00:00Z' }, 'isolated');
  await lookup({ ...tx, signed: 2, expires: null }, 'isolated');
  await lookup({ ...tx, signed: 3 }, 'isolated', []);
  await lookup({ ...tx, token: b }, 'conflict');
  await checkLegacyProtection(user, expired, tx, lookup);
  await checkLegacyReplacement(user, expired, tx, lookup);
  await lookup({ ...tx, signed: 4 }, 'applied');
  await scalar("select raw_app_meta_data->>'membership_environment' from auth.users where id='" + user + "'", 'sandbox');
  await scalar("select plan_snapshot from user_account_state where user_id='" + user + "'", 'plus');
  await db.query('delete from auth.users where id=$1', [user]);
}

async function checkLegacyProtection(user, expired, tx, lookup) {
  const protectedPlans = [
    { membership_source: 'stripe' }, { membership_environment: 'production' },
    { membership_source: 'gift', membership_expires_at: '2099-01-01T00:00:00Z' },
    { membership_source: 'gift', membership_expires_at: null },
    { membership_source: null, membership_expires_at: null, membership_original_transaction_id: 'old' },
    { membership_source: null, membership_expires_at: null, membership_transaction_id: 'old-tx' },
    { membership_source: null, membership_expires_at: null, membership_product_id: 'old-product' },
    ...[null, 'infinity', '-infinity', 'yesterday', '2020-02-31T00:00:00Z', '2099-01-01T00:00:00Z']
      .map(membership_expires_at => ({ membership_expires_at })),
  ];
  for (const fields of protectedPlans) {
    const meta = { ...expired, ...fields };
    await db.query('update auth.users set raw_app_meta_data=$1 where id=$2', [meta, user]);
    await lookup(tx, 'isolated');
    const { rows } = await db.query('select raw_app_meta_data from auth.users where id=$1', [user]);
    assert.deepEqual(rows[0].raw_app_meta_data, meta);
    checks++;
  }
  await db.query('update auth.users set raw_app_meta_data=$1 where id=$2', [expired, user]);
  await db.exec('begin');
  await db.query("select claim_iap_subscription('production','production-chain',$1)", [user]);
  await lookup(tx, 'isolated');
  await db.exec('rollback');
}

async function checkBarePlus(user, tx, lookup) {
  await db.exec('begin');
  await db.query('update auth.users set raw_app_meta_data=$1 where id=$2', [{ membership_plan: 'plus' }, user]);
  const event = { ...tx, type: 'SUBSCRIBED', uuid: 'bare', signed: 5, purchased: 2, transaction_id: 'renewed' };
  await lookup({ ...event, uuid: 'past', signed: 4, expires: '2020-06-01T00:00:00Z' }, 'isolated');
  await lookup(event, 'applied');
  await scalar("select raw_app_meta_data->>'membership_environment' from auth.users where id='" + user + "'", 'sandbox');
  await db.exec('rollback');
}

async function checkLegacyReplacement(user, expired, tx, lookup) {
  await checkBarePlus(user, tx, lookup);
  const marker = { membership_plan: 'plus' };
  for (const meta of [marker, { ...expired, membership_source: 'gift' }, { ...expired, membership_source: null }]) {
    await db.exec('begin');
    await db.query('update auth.users set raw_app_meta_data=$1 where id=$2', [meta, user]);
    const notification = { ...tx, type: 'SUBSCRIBED', uuid: 'initial', signed: 4 };
    await lookup(notification, 'isolated', []);
    await lookup({ ...tx, signed: 5 }, 'stale');
    const { rows } = await db.query(`
      select raw_app_meta_data->>'membership_environment' as env,
        raw_app_meta_data->>'membership_source' as source,
        (raw_app_meta_data->>'membership_expires_at')::timestamptz = l.expires as paid_until,
        s.plan_snapshot as plan, s.plan_expires_at = l.expires as synced
      from auth.users u join user_account_state s on s.user_id=u.id
      join iap_subscription_owners o on o.user_id=u.id
      join iap_latest l using(environment,original_id) where u.id=$1`, [user]);
    assert.deepEqual(rows, [{ env: 'sandbox', source: 'iap', paid_until: true, plan: 'plus', synced: true }]);
    checks++;
    await lookup({ ...notification, uuid: 'refund', type: 'REFUND', signed: 6, expires: null }, 'applied');
    await scalar("select plan_snapshot from user_account_state where user_id='" + user + "'", 'free');
    await db.exec('rollback');
  }
}

async function subscriptions() {
  const claim = id => "select claim_iap_subscription('sandbox','order','" + id + "')";
  await role('anon');
  await denied(claim(a));
  await role('authenticated', a);
  await denied(claim(a));
  await role('service_role');
  await scalar(claim(a), true);
  await scalar(claim(a), true);
  await scalar(claim(b), false);
  await scalar('select count(*)::int from iap_subscription_owners', 1);
  await db.exec('reset role');
  await db.query('delete from auth.users where id=$1', [a]);
  await scalar('select count(*)::int from iap_subscription_owners', 0);
  await scalar('select count(*)::int from user_feedback', 0);
}

try {
  for (const step of [fixtures, install, accounts, photos, feedback, lifecycle, legacySandbox, subscriptions]) {
    await step();
    console.log(step.name + ' passed');
  }
  console.log(checks + ' SQL assertions passed in memory');
} catch (error) {
  console.error(error.code, error.message, error.position ?? '');
  process.exitCode = 1;
} finally {
  await db.close();
}
