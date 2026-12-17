// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> docs/AI_USAGE_INVENTORY.md -> api/README.md
export { createDeepSeekClient as createAiChatClient } from './deepseek-runtime.js';
import { resolveDeepSeekRuntime } from './deepseek-runtime.js';

export type AiFeature = 'annotation' | 'classify' | 'magic_pen' | 'todo_decompose'
  | 'diary' | 'insight' | 'profile' | 'plant';
export type AiProvider = 'deepseek';
export type AiChatRuntime = ReturnType<typeof resolveDeepSeekRuntime>;
export type AiRoute = Pick<AiChatRuntime, 'model' | 'provider'>;

export function resolveAiRoute(feature: AiFeature, _lang?: string): AiRoute {
  const model = feature === 'diary'
    ? process.env.DEEPSEEK_PRO_MODEL?.trim() || 'deepseek-v4-pro'
    : process.env.DEEPSEEK_FLASH_MODEL?.trim() || 'deepseek-flash';
  return { provider: 'deepseek', model };
}

export function resolveAiChatRuntime(feature: AiFeature, lang?: string) {
  return resolveDeepSeekRuntime(resolveAiRoute(feature, lang));
}

export function aiChatRequestOptions(_provider: AiProvider) {
  return { thinking: { type: 'disabled' as const } };
}
