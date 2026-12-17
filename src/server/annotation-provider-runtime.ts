// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> docs/AI_USAGE_INVENTORY.md -> api/README.md
import { resolveDeepSeekRuntime } from './deepseek-runtime.js';
export { createDeepSeekClient as createAnnotationClient } from './deepseek-runtime.js';
export type AnnotationProvider = 'deepseek';
export function resolveAnnotationRuntime(model: string, _lang?: string) {
  return resolveDeepSeekRuntime({ model, baseURL: process.env.ANNOTATION_DEEPSEEK_BASE_URL });
}
