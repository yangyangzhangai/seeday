import { describe, expect, it } from 'vitest';
import { getAnnotationConfigFromPreferences, resolveMembershipState } from './useAuthStore';

describe('useAuthStore membership helpers', () => {
  const nowMs = Date.parse('2026-12-01T00:00:00Z');
  const trial = { trial_started_at: new Date(nowMs).toISOString() };
  const paid = { membership_plan: 'plus', membership_expires_at: new Date(nowMs + 1).toISOString() };

  it('checks only server-controlled metadata and rejects stale flags', () => {
    expect(resolveMembershipState({ user_metadata: { ...paid, ...trial } }, { nowMs }).isPlus).toBe(false);
    for (const expiry of [undefined, 'invalid', new Date(nowMs).toISOString()]) {
      const app_metadata = { ...paid, membership_expires_at: expiry };
      expect(resolveMembershipState({ app_metadata }, { nowMs }).plan).toBe('free');
    }
    expect(resolveMembershipState({ app_metadata: paid }, { nowMs }).source).toBe('metadata');
  });

  it('grants exactly seven days from a trusted trial start', () => {
    const account = { app_metadata: trial };
    expect(resolveMembershipState(account, { nowMs: nowMs - 1 }).isPlus).toBe(false);
    expect(resolveMembershipState(account, { nowMs }).source).toBe('trial');
    expect(resolveMembershipState(account, { nowMs: nowMs + 604800000 }).isPlus).toBe(false);
  });

  it('gives plus users the expanded annotation quota', () => {
    expect(
      getAnnotationConfigFromPreferences(
        {
          aiModeEnabled: true,
          annotationDropRate: 'low',
        },
        true,
      ),
    ).toEqual({
      enabled: true,
      dailyLimit: 99,
      dropRate: 'low',
    });
  });

  it.each(['low', 'medium'] as const)('limits free accounts to five annotations at %s', (rate) => {
    expect(
      getAnnotationConfigFromPreferences(
        {
          aiModeEnabled: true,
          annotationDropRate: rate,
        },
        false,
      ),
    ).toEqual({
      enabled: true,
      dailyLimit: 5,
      dropRate: rate,
    });
  });
});
