// DOC-DEPS: src/api/README.md -> docs/AI_USAGE_INVENTORY.md
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { callDeleteAccountAPI, callPlantGenerateAPI, callLiveInputTelemetryIngestAPI } from './client';
import { AI_CONSENT_VERSION } from '../lib/aiConsent';
import { captureAccountScope } from '../store/storageScope';
import { invalidateAccountSession } from '../store/accountSession';

const mocks = vi.hoisted(() => ({ session: vi.fn(), state: vi.fn(), send: vi.fn(), metrics: vi.fn() }));
vi.mock('../store/useAuthStore', () => ({ useAuthStore: { getState: mocks.state } }));
vi.mock('../lib/diagnostics', () => ({
  createInstrumentedFetch: () => mocks.send, logDiagnostic: vi.fn(), formatUserFacingDiagnostic: vi.fn(),
}));
vi.mock('../lib/supabase-utils', () => ({ getSupabaseSession: mocks.session }));
vi.mock('../lib/inputMetrics', () => ({ inputMetricsAllowed: mocks.metrics }));

const user = { id: 'owner' };
const grant = { user, accountState: { aiConsentStatus: 'granted', aiConsentVersion: AI_CONSENT_VERSION } };
const plant = { date: '2026-12-16', timezone: 'UTC' };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.state.mockReturnValue(grant);
  mocks.session.mockResolvedValue({ user, access_token: 'synthetic' });
  mocks.send.mockImplementation(async () => Response.json({ success: true }));
});

describe('account and consent checks', () => {
  it.each(['withdrawn', 'declined', 'unknown'])('forces a static plant after %s', async status => {
    mocks.state.mockReturnValue({ user, accountState: { ...grant.accountState, aiConsentStatus: status } });
    await callPlantGenerateAPI({ ...plant, allowAi: true });
    expect(JSON.parse(mocks.send.mock.calls[0][1].body).allowAi).toBe(false);
  });
  it('requires valid consent before and after session loading', async () => {
    mocks.state.mockReturnValueOnce(grant).mockReturnValueOnce({ user, accountState: null });
    await callPlantGenerateAPI(plant);
    await callPlantGenerateAPI(plant);
    expect(mocks.send.mock.calls.map(([, options]) => JSON.parse(options.body).allowAi)).toEqual([false, true]);
  });
  it('aborts deletion if the signed in account changed', async () => {
    await expect(callDeleteAccountAPI(captureAccountScope('other'))).rejects.toBeDefined();
    const request = callDeleteAccountAPI(captureAccountScope(user.id));
    invalidateAccountSession();
    await expect(request).rejects.toBeDefined();
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('does not transmit input metrics by default', async () => {
    const event = { eventType: 'correction', fromKind: 'activity', toKind: 'mood', inputLength: 6 } as const;
    await callLiveInputTelemetryIngestAPI(event);
    expect(mocks.send).not.toHaveBeenCalled();
    mocks.metrics.mockReturnValue(true);
    await callLiveInputTelemetryIngestAPI(event);
    expect(JSON.parse(mocks.send.mock.calls[0][1].body)).toEqual({ ...event, metricsOptIn: true });
  });
});
