// DOC-DEPS: LLM.md -> docs/AI_USAGE_INVENTORY.md -> src/server/ai-routing.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveAiRoute, resolveAiChatRuntime, type AiFeature } from './ai-routing';
import { resolveAnnotationRuntime } from './annotation-provider-runtime';

const features: AiFeature[] = ['annotation', 'classify', 'magic_pen', 'todo_decompose',
  'diary', 'insight', 'profile', 'plant'];

beforeEach(() => {
  vi.stubEnv('DEEPSEEK_FLASH_MODEL', '');
  vi.stubEnv('DEEPSEEK_PRO_MODEL', '');
  vi.stubEnv('DEEPSEEK_API_KEY', 'test-deepseek-key');
  vi.stubEnv('DEEPSEEK_BASE_URL', 'https://api.deepseek.com/v1/');
});
afterEach(() => vi.unstubAllEnvs());

describe('central AI configuration', () => {
  it.each(features)('defaults %s to DeepSeek in every language', (feature) => {
    for (const lang of ['zh', 'en', 'it']) {
      expect(resolveAiRoute(feature, lang)).toEqual({ provider: 'deepseek',
        model: feature === 'diary' ? 'deepseek-v4-pro' : 'deepseek-flash' });
    }
  });

  it('rejects other hosts before making any request', () => {
    vi.stubEnv('DEEPSEEK_BASE_URL', 'https://api.deepseek.com.invalid/v1');
    expect(() => resolveAiChatRuntime('plant')).toThrow('invalid_deepseek_config');
  });

  it('switches model aliases without accidentally switching provider', () => {
    vi.stubEnv('DEEPSEEK_FLASH_MODEL', 'custom-flash-alias');
    vi.stubEnv('DEEPSEEK_PRO_MODEL', 'custom-pro-alias');
    expect(resolveAiRoute('diary').model).toBe('custom-pro-alias');
    expect(resolveAnnotationRuntime(resolveAiRoute('annotation', 'en').model, 'en'))
      .toMatchObject({ provider: 'deepseek', apiKey: 'test-deepseek-key' });
  });

});
