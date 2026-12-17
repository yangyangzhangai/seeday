// DOC-DEPS: api/README.md -> docs/SEEDAY_B_CODE_AUDIT.md
import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/live-input-telemetry';

const mocks = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock('./supabase-request-auth.js', () => ({
  requireSupabaseRequestAuth: async () => ({
    user: { id: 'owner' }, userClient: { from: () => ({ insert: mocks.insert }) },
  }),
}));

async function post(body: Record<string, unknown>) {
  const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  await handler({ method: 'POST', body } as Parameters<typeof handler>[0], res as unknown as Parameters<typeof handler>[1]);
  return res;
}

const event = {
  eventType: 'classification', inputLength: 12, kind: 'mood', confidence: 'high',
  internalKind: 'standalone_mood', reasons: ['ai_called:false', 'private phrase'],
  rawInput: 'private phrase', mood: 'private mood', messageId: 'private reference', sessionId: 'session',
};

describe('input metrics persistence', () => {
  beforeEach(() => {
    mocks.insert.mockReset().mockReturnValue({ select: () => ({ single: async () => ({ data: { id: 1 } }) }) });
  });
  it('ignores events from clients without explicit opt-in', async () => {
    const res = await post(event);
    expect(res.json).toHaveBeenCalledWith({ success: true, skipped: true });
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it('persists only allowed classification fields', async () => {
    await post({ ...event, metricsOptIn: true });
    expect(mocks.insert).toHaveBeenCalledWith({
      user_id: 'owner', event_type: 'classification', input_length: 12, kind: 'mood',
      internal_kind: 'standalone_mood', confidence: 'high', reasons: ['ai_called:false'],
    });
  });
  it('reduces corrections to the two categories and input length', async () => {
    await post({ ...event, metricsOptIn: true, eventType: 'correction', fromKind: 'activity', toKind: 'mood' });
    expect(mocks.insert).toHaveBeenCalledWith({
      user_id: 'owner', event_type: 'correction', input_length: 12, from_kind: 'activity', to_kind: 'mood',
    });
  });
});
