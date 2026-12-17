// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> docs/AI_USAGE_INVENTORY.md -> api/README.md


export const DEFAULT_DEEPSEEK_BASE_URL = 'https://api.deepseek.com/v1';
export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-flash';

type DeepSeekRuntimeOverrides = {
  apiKey?: string;
  baseURL?: string;
  model?: string;
};

function firstNonEmpty(...values: Array<string | undefined>): string {
  return values.map((value) => String(value || '').trim()).find(Boolean) || '';
}

export function resolveDeepSeekRuntime(overrides: DeepSeekRuntimeOverrides = {}): {
  provider: 'deepseek';
  apiKey: string;
  baseURL: string;
  model: string;
} {
  const baseURL = firstNonEmpty(overrides.baseURL, process.env.DEEPSEEK_BASE_URL, DEFAULT_DEEPSEEK_BASE_URL)
    .replace(/\/+$/, '');
  if (!['https://api.deepseek.com', DEFAULT_DEEPSEEK_BASE_URL].includes(baseURL)) {
    throw new Error('invalid_deepseek_config');
  }
  return {
    provider: 'deepseek',
    apiKey: firstNonEmpty(overrides.apiKey, process.env.DEEPSEEK_API_KEY),
    baseURL,
    model: firstNonEmpty(overrides.model, DEFAULT_DEEPSEEK_MODEL),
  };
}

export function getDeepSeekChatCompletionsUrl(baseURL: string): string {
  return `${baseURL.replace(/\/+$/, '')}/chat/completions`;
}

interface Completion {
  id?: string;
  usage?: unknown;
  choices: { message: { content?: string }; finish_reason?: string }[];
}

export function createDeepSeekClient(runtime: { apiKey: string; baseURL: string }) {
  async function create(body: Record<string, unknown>): Promise<Completion> {
    const url = new URL(getDeepSeekChatCompletionsUrl(runtime.baseURL));
    if (url.origin !== 'https://api.deepseek.com' || !runtime.apiKey) throw new Error('invalid_deepseek_config');
    const response = await fetch(url.href, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25000),
      headers: { Authorization: 'Bearer ' + runtime.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error('deepseek_http_' + response.status);
    return response.json() as Promise<Completion>;
  }
  return { chat: { completions: { create } } };
}
export type DeepSeekClient = ReturnType<typeof createDeepSeekClient>;
