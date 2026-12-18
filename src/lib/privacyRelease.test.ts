// DOC-DEPS: src/features/profile/README.md -> docs/AI_USAGE_INVENTORY.md
import { afterEach, expect, it, vi } from 'vitest';
import { resources } from '../i18n/resources';
import { AI_CONSENT_VERSION, shouldPromptAiConsent } from './aiConsent';
import { inputMetricsAllowed, setInputMetrics } from './inputMetrics';

afterEach(() => { vi.unstubAllGlobals(); });

it('keeps input metrics optional, per account and separate from AI consent', () => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  expect(inputMetricsAllowed('a')).toBe(false);
  expect(setInputMetrics('a', true)).toBe(true);
  expect(inputMetricsAllowed('b')).toBe(false);
  expect(inputMetricsAllowed()).toBe(false);
  expect(setInputMetrics('a', false)).toBe(false);
  expect(inputMetricsAllowed('a')).toBe(false);
});

it('preserves existing grants and does not re-prompt declines or withdrawals', () => {
  for (const aiConsentStatus of ['granted', 'declined', 'withdrawn'] as const) {
    const aiConsentVersion = aiConsentStatus === 'granted' ? '2026-12-16.v2' : 'old';
    expect(shouldPromptAiConsent('a', 'a', { aiConsentVersion, aiConsentStatus })).toBe(false);
  }
  expect(shouldPromptAiConsent('a', 'a', { aiConsentVersion: 'old', aiConsentStatus: 'granted' })).toBe(true);
  expect(AI_CONSENT_VERSION).toBe('2026-12-16.v2');
});

it.each(Object.keys(resources) as Array<keyof typeof resources>)('keeps %s privacy and consent consistent', lang => {
  const copy = resources[lang].translation;
  for (const text of [copy.ai_consent_intro, copy.ai_consent_providers_body,
    copy.ai_consent_control_body, copy.ai_consent_checkbox, copy.privacy_s3_body]) {
    expect(text).toContain('DeepSeek');
    expect(text).not.toMatch(/OpenAI|Gemini/i);
  }
  for (const provider of ['Open-Meteo', 'Supabase', 'Vercel', 'Apple', 'Google']) {
    expect(copy.privacy_s4_body).toContain(provider);
  }
  expect(copy.privacy_s2_body).toContain(copy.ai_consent_settings_label);
  expect(copy.privacy_s6_body).toContain(copy.ai_consent_settings_label);
  expect(copy.privacy_s2_body).toMatch(/默认关闭|off by default|disattivate per impostazione predefinita/i);
  expect(copy.privacy_s2_body).toMatch(/独立于输入统计|does not control these records|indipendenti dalle statistiche/i);
});
