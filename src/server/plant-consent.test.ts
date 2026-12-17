// DOC-DEPS: docs/AI_USAGE_INVENTORY.md -> api/README.md
import { beforeEach, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { AI_CONSENT_VERSION } from '../lib/aiConsent';
import handler from '../../api/plant-generate';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), consent: vi.fn(), generate: vi.fn(), insert: vi.fn(), filter: vi.fn(),
}));
vi.mock('./plant-shared.js', async importOriginal => ({
  ...await importOriginal<typeof import('./plant-shared')>(), requirePlantAuth: mocks.auth,
}));
vi.mock('./plant-diary-service.js', () => ({
  FREE_FALLBACK_TEXT: { en: 'static' }, generatePlantDiaryWithFallback: mocks.generate,
}));

function query(table: string) {
  const messages = [{ id: 'm', activity_type: 'study', content: 'private entry',
    timestamp: Date.UTC(2026, 0, 5, 12), duration: 100, is_mood: false }];
  return {
    eq: table === 'user_account_state' ? mocks.filter : vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(), lt: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(),
    lte: () => ({ data: [] }), select: vi.fn().mockReturnThis(),
    order: () => ({ data: table === 'messages' ? messages : [] }),
    maybeSingle: table === 'user_account_state' ? mocks.consent : () => ({ data: null }),
    insert: mocks.insert,
    single: () => ({ data: { id: 'plant', ...mocks.insert.mock.calls[0][0] } }),
  };
}

async function generate(allowAi?: boolean, plus = true) {
  const paid = { membership_plan: 'plus', membership_expires_at: new Date(Date.now() + 60000).toISOString() };
  mocks.auth.mockResolvedValue({ user: { id: 'owner', app_metadata: plus ? paid : {} }, db: { from: query } });
  const body = { date: '2026-01-05', timezone: 'UTC', lang: 'en', allowAi };
  const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  await handler({ method: 'POST', body } as VercelRequest, res as unknown as VercelResponse);
  expect(res.status).toHaveBeenCalledWith(200);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'generated' }));
}

const grant = { ai_consent_status: 'granted', ai_consent_version: AI_CONSENT_VERSION };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.filter.mockReturnThis();
  mocks.insert.mockReturnThis();
  mocks.consent.mockResolvedValue({ data: grant });
  mocks.generate.mockResolvedValue({ chosenPlantId: 'tap_early_0001', diaryText: 'ai', diaryStatus: 'ready' });
});

it.each([[false, true], [undefined, true], [true, false]])('uses static text when allowAi=%s and plus=%s',
  async (allowAi, plus) => {
    await generate(allowAi, plus);
    expect(mocks.consent).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(mocks.insert.mock.calls[0][0].diary_text).toBe('static');
  });

it.each(['withdrawn', 'old', 'error', 'offline'])('avoids external generation when consent is %s', async mode => {
  if (mode === 'withdrawn') mocks.consent.mockResolvedValue({ data: { ...grant, ai_consent_status: mode } });
  if (mode === 'old') mocks.consent.mockResolvedValue({ data: { ...grant, ai_consent_version: mode } });
  if (mode === 'error') mocks.consent.mockResolvedValue({ error: { message: 'unavailable' } });
  if (mode === 'offline') mocks.consent.mockRejectedValue(new Error('offline'));
  await generate(true);
  expect(mocks.generate).not.toHaveBeenCalled();
  expect(mocks.insert.mock.calls[0][0].diary_text).toBe('static');
});

it('uses the owner consent and passes activity summaries for an eligible account', async () => {
  await generate(true);
  expect(mocks.filter).toHaveBeenCalledWith('user_id', 'owner');
  expect(mocks.generate).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(mocks.generate.mock.calls[0][0])).not.toContain('private entry');
  expect(mocks.insert.mock.calls[0][0].diary_text).toBe('ai');
});
