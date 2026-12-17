// DOC-DEPS: api/README.md -> docs/SEEDAY_B_CODE_AUDIT.md
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import handler from '../../api/live-input-telemetry';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), from: vi.fn(), limit: vi.fn(), select: vi.fn() }));
vi.mock('./supabase-request-auth.js', async importOriginal => ({
  ...await importOriginal<typeof import('./supabase-request-auth')>(), requireSupabaseRequestAuth: mocks.auth,
}));

async function dashboard(user: Record<string, unknown>, connected = true) {
  const adminClient = connected ? { from: mocks.from } : null;
  mocks.auth.mockResolvedValue({ user: { id: 'owner', ...user }, adminClient });
  const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  const req = { method: 'GET', query: { module: 'feedback' } } as unknown as VercelRequest;
  await handler(req, res as unknown as VercelResponse);
  expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  return res;
}

const staff = { app_metadata: { role: 'staff' } };
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('LIVE_INPUT_ADMIN_EMAILS', 'staff@example.test');
  vi.stubEnv('LIVE_INPUT_ADMIN_USER_IDS', '');
  mocks.from.mockReturnValue({ select: mocks.select, order: vi.fn().mockReturnThis(), limit: mocks.limit });
  mocks.select.mockReturnThis();
});
afterEach(() => vi.unstubAllEnvs());

it.each([{}, { user_metadata: { role: 'admin' } }, { email: 'staff@example.test' }])(
  'does not query feedback for untrusted identities', async user => {
    const res = await dashboard(user);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(mocks.from).not.toHaveBeenCalled();
  });

it('does not fall back to a client-side query', async () => {
  const res = await dashboard(staff, false);
  expect(res.status).toHaveBeenCalledWith(503);
  expect(mocks.from).not.toHaveBeenCalled();
});

it('only returns dashboard columns and bounds the query for staff', async () => {
  mocks.limit.mockResolvedValue({ data: [{ id: 'ticket' }] });
  const res = await dashboard(staff);
  expect(mocks.from).toHaveBeenCalledWith('user_feedback');
  expect(mocks.select).toHaveBeenCalledWith('id, email, subject, issue_type, description, created_at');
  expect(mocks.limit).toHaveBeenCalledWith(200);
  expect(res.json).toHaveBeenCalledWith({ rows: [{ id: 'ticket' }] });
});

it('does not pass database errors through to a verified admin', async () => {
  mocks.limit.mockRejectedValue(new Error('private text'));
  const res = await dashboard({ email: 'staff@example.test', email_confirmed_at: '2026-01-01' });
  expect(res.status).toHaveBeenCalledWith(503);
  expect(res.json).toHaveBeenCalledWith({ error: 'feedback_unavailable' });
});
