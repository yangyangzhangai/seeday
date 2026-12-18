// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> src/api/README.md
/**
 * 前端 API Client - 调用 Vercel Serverless Functions
 * 
 * 所有 AI 请求都通过服务端中转，API Key 不会暴露在前端
 */

import { inputMetricsAllowed } from '../lib/inputMetrics';
import { captureAccountSession } from '../store/accountSession';
import { normalizeAiCompanionMode, type AiCompanionMode } from '../lib/aiCompanion';
import { hasCurrentAiConsent } from '../lib/aiConsent';
import { getSupabaseSession } from '../lib/supabase-utils';
import {
  createInstrumentedFetch,
  formatUserFacingDiagnostic,
  logDiagnostic,
} from '../lib/diagnostics';
import { getStorageScopeRevision, isAccountScopeCurrent, type AccountScopeSnapshot } from '../store/storageScope';
import { useAuthStore } from '../store/useAuthStore';
import type { UserProfileV2 } from '../types/userProfile';
import type {
  UserAnalyticsDashboardResponse,
  UserAnalyticsLookupResponse,
} from '../types/userAnalytics';
import type { ProfileSettingsTelemetryDashboardResponse } from '../types/profileSettingsTelemetry';
import type {
  PlantAssetTelemetryRequest,
  PlantAssetTelemetryResponse,
  PlantGenerateRequest,
  PlantGenerateResponse,
  PlantHistoryResponse,
} from '../types/plant';
import type {
  LiveInputTelemetryDashboardResponse,
  LiveInputTelemetryIngestRequest,
  LiveInputTelemetryIngestResponse,
} from '../services/input/liveInputTelemetryApi';
import type {
  AnnotationRequest,
  AnnotationResponse,
} from '../types/annotation';

const configuredApiBase = String(import.meta.env.VITE_API_BASE ?? '')
  .trim()
  .replace(/\/+$/, '');
const API_BASE = configuredApiBase || '/api';
const apiFetch = createInstrumentedFetch('vercel-api');

interface ApiErrorShape {
  code?: string;
  error?: string;
  message?: string;
  details?: unknown;
}

export type ApiErrorCode =
  | 'ai_consent_required'
  | 'ai_consent_verification_failed'
  | 'membership_required'
  | 'iap_account_mismatch'
  | 'unauthorized'
  | 'network_error'
  | 'server_error'
  | 'unknown';

interface ApiClientErrorOptions {
  code: ApiErrorCode;
  status?: number;
  details?: unknown;
  path?: string;
  requestId?: string;
  traceId?: string;
}

export class ApiClientError extends Error {
  readonly code: ApiErrorCode;

  readonly status?: number;

  readonly details?: unknown;

  readonly path?: string;

  readonly requestId?: string;

  readonly traceId?: string;

  constructor(message: string, options: ApiClientErrorOptions) {
    super(message);
    this.name = 'ApiClientError';
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
    this.path = options.path;
    this.requestId = options.requestId;
    this.traceId = options.traceId;
  }
}

export function isApiClientError(error: unknown): error is ApiClientError {
  return error instanceof ApiClientError;
}

export function isMembershipRequiredError(error: unknown): boolean {
  return isApiClientError(error)
    ? error.code === 'membership_required'
    : (error instanceof Error && error.message.trim().toLowerCase() === 'membership_required');
}

type ApiLang = 'zh' | 'en' | 'it';
type SubscriptionAction = 'activate' | 'restore';
type SubscriptionSource = 'iap' | 'stripe';
type SubscriptionPlanType = 'monthly' | 'annual';

let apiRequestSeq = 0;

function createApiRequestId(path: string): string {
  apiRequestSeq += 1;
  const normalized = path.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '') || 'api';
  return `${normalized}-${Date.now().toString(36)}-${apiRequestSeq}`;
}

function logApiDebug(step: string, payload: Record<string, unknown>): void {
  if (!import.meta.env.DEV) return;
  logDiagnostic(step.endsWith('.error') ? 'warn' : 'info', `api.${step}`, payload);
}

function inferApiErrorCode(status: number | undefined, rawCode: unknown, rawMessage: string): ApiErrorCode {
  const normalizedCode = typeof rawCode === 'string' ? rawCode.trim().toLowerCase() : '';
  const normalizedMessage = rawMessage.trim().toLowerCase();

  if (status === 409 && (normalizedCode === 'iap_account_mismatch' || normalizedMessage === 'iap_account_mismatch')) {
    return 'iap_account_mismatch';
  }
  if (normalizedCode === 'membership_required' || normalizedMessage === 'membership_required') {
    return 'membership_required';
  }
  if (normalizedCode === 'ai_consent_required' || normalizedMessage === 'ai_consent_required') {
    return 'ai_consent_required';
  }
  if (
    normalizedCode === 'ai_consent_verification_failed'
    || normalizedMessage === 'ai_consent_verification_failed'
  ) {
    return 'ai_consent_verification_failed';
  }
  if (status === 401 || normalizedCode === 'unauthorized' || normalizedMessage === 'unauthorized') {
    return 'unauthorized';
  }
  if (status !== undefined && status >= 500) {
    return 'server_error';
  }
  return 'unknown';
}

function buildApiClientError(params: {
  path: string;
  requestId: string;
  message: string;
  rawMessage?: string;
  status?: number;
  details?: unknown;
  code?: unknown;
  traceId?: string;
}): ApiClientError {
  return new ApiClientError(params.message, {
    code: inferApiErrorCode(params.status, params.code, params.rawMessage ?? params.message),
    status: params.status,
    details: params.details,
    path: params.path,
    requestId: params.requestId,
    traceId: params.traceId,
  });
}

function createUnauthorizedApiError(path: string): ApiClientError {
  const requestId = createApiRequestId(path);
  return buildApiClientError({
    path,
    requestId,
    message: 'Unauthorized',
    status: 401,
    code: 'unauthorized',
  });
}

function createAiConsentRequiredError(path: string): ApiClientError {
  const requestId = createApiRequestId(path);
  return buildApiClientError({
    path,
    requestId,
    message: 'ai_consent_required',
    status: 403,
    code: 'ai_consent_required',
  });
}

async function postJson<TReq, TRes>(path: string, body: TReq, init?: RequestInit): Promise<TRes> {
  const requestId = createApiRequestId(path);
  const startedAt = Date.now();
  logApiDebug('request.start', {
    requestId,
    path,
  });

  let response: Response;
  try {
    response = await apiFetch(`${API_BASE}${path}`, {
      ...(init ?? {}),
      method: 'POST',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        'X-Tshine-Request-Id': requestId,
        ...(init?.headers ?? {}),
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    const elapsedMs = Date.now() - startedAt;
    logApiDebug('request.network_error', {
      requestId,
      path,
      elapsedMs,
      error,
    });
    throw new ApiClientError(formatUserFacingDiagnostic(`Vercel API ${path}`, error, {
      requestId,
      path,
      elapsedMs,
    }), {
      code: 'network_error',
      path,
      requestId,
      details: error,
    });
  }

  const elapsedMs = Date.now() - startedAt;
  const responseText = await response.text();
  const traceId = response.headers.get('X-Magic-Pen-Trace-Id') || undefined;

  let parsedBody: unknown = undefined;
  if (responseText.trim()) {
    try {
      parsedBody = JSON.parse(responseText);
    } catch {
      parsedBody = undefined;
    }
  }

  if (!response.ok) {
    const error = (parsedBody || { error: 'Unknown error' }) as ApiErrorShape;
    const message = error.error || error.message || `HTTP ${response.status}`;
    logApiDebug('request.error', {
      requestId,
      path,
      status: response.status,
      elapsedMs,
      traceId,
      error: message,
    });
    const detailedMessage = formatUserFacingDiagnostic(`Vercel API ${path}`, message, {
      status: response.status,
      code: error.code,
      requestId,
      traceId,
      path,
      elapsedMs,
    });
    const apiError = buildApiClientError({
      path,
      requestId,
      status: response.status,
      details: error.details,
      code: error.code,
      message: detailedMessage,
      rawMessage: typeof message === 'string' ? message : undefined,
      traceId,
    });
    throw apiError;
  }

  logApiDebug('request.success', {
    requestId,
    path,
    status: response.status,
    elapsedMs,
    traceId,
    hasBody: parsedBody !== undefined,
  });

  if (parsedBody === undefined) {
    throw buildApiClientError({
      path,
      requestId,
      status: response.status,
      message: formatUserFacingDiagnostic(`Vercel API ${path}`, 'Invalid JSON response', {
        status: response.status,
        requestId,
        traceId,
        path,
      }),
      traceId,
    });
  }

  return parsedBody as TRes;
}

async function getJson<TRes>(path: string, init?: RequestInit): Promise<TRes> {
  const requestId = createApiRequestId(path);
  const startedAt = Date.now();
  logApiDebug('request.start', {
    requestId,
    path,
  });

  let response: Response;
  try {
    response = await apiFetch(`${API_BASE}${path}`, {
      method: 'GET',
      ...(init ?? {}),
      credentials: 'omit',
      headers: {
        'X-Tshine-Request-Id': requestId,
        ...(init?.headers ?? {}),
      },
    });
  } catch (error) {
    const elapsedMs = Date.now() - startedAt;
    logApiDebug('request.network_error', {
      requestId,
      path,
      elapsedMs,
      error,
    });
    throw new ApiClientError(formatUserFacingDiagnostic(`Vercel API ${path}`, error, {
      requestId,
      path,
      elapsedMs,
    }), {
      code: 'network_error',
      path,
      requestId,
      details: error,
    });
  }

  const elapsedMs = Date.now() - startedAt;
  const responseText = await response.text();

  let parsedBody: unknown = undefined;
  if (responseText.trim()) {
    try {
      parsedBody = JSON.parse(responseText);
    } catch {
      parsedBody = undefined;
    }
  }

  if (!response.ok) {
    const error = (parsedBody || { error: 'Unknown error' }) as ApiErrorShape;
    const message = error.error || error.message || `HTTP ${response.status}`;
    logApiDebug('request.error', {
      requestId,
      path,
      status: response.status,
      elapsedMs,
      error: message,
    });
    const detailedMessage = formatUserFacingDiagnostic(`Vercel API ${path}`, message, {
      status: response.status,
      code: error.code,
      requestId,
      path,
      elapsedMs,
    });
    throw buildApiClientError({
      path,
      requestId,
      status: response.status,
      details: error.details,
      code: error.code,
      message: detailedMessage,
    });
  }

  if (parsedBody === undefined) {
    throw buildApiClientError({
      path,
      requestId,
      status: response.status,
      message: formatUserFacingDiagnostic(`Vercel API ${path}`, 'Invalid JSON response', {
        status: response.status,
        requestId,
        path,
      }),
    });
  }

  return parsedBody as TRes;
}

async function getAuthHeaders(expectedUserId?: string): Promise<Record<string, string>> {
  const session = await getSupabaseSession();
  if (!session?.access_token || (expectedUserId && session.user.id !== expectedUserId)) {
    return {};
  }
  return {
    Authorization: `Bearer ${session.access_token}`,
  };
}

async function postAiJson<TReq, TRes>(path: string, body: TReq): Promise<TRes> {
  const { user, accountState } = useAuthStore.getState();
  const userId = user?.id;
  if (!userId) throw createUnauthorizedApiError(path);
  if (!hasCurrentAiConsent(accountState)) {
    throw createAiConsentRequiredError(path);
  }
  const sameSession = captureAccountSession(userId);
  const scopeRevision = getStorageScopeRevision();
  const headers = await getAuthHeaders(userId);
  const current = useAuthStore.getState();
  if (!headers.Authorization || !sameSession(current.user?.id) || getStorageScopeRevision() !== scopeRevision) {
    throw createUnauthorizedApiError(path);
  }
  if (!hasCurrentAiConsent(current.accountState) || current.accountState?.aiConsentUpdatedAt !== accountState?.aiConsentUpdatedAt) {
    throw createAiConsentRequiredError(path);
  }
  const response = await postJson<TReq, TRes>(path, body, { headers });
  const latest = useAuthStore.getState();
  if (!sameSession(latest.user?.id) || getStorageScopeRevision() !== scopeRevision) throw createUnauthorizedApiError(path);
  if (!hasCurrentAiConsent(latest.accountState)
    || latest.accountState?.aiConsentUpdatedAt !== accountState?.aiConsentUpdatedAt) throw createAiConsentRequiredError(path);
  return response;
}

async function aiRequestContext(path: string) {
  const state = useAuthStore.getState();
  const current = captureAccountSession(state.user?.id);
  const revision = getStorageScopeRevision();
  const session = await getSupabaseSession();
  const latest = useAuthStore.getState();
  if (!session?.access_token || getStorageScopeRevision() !== revision || !current(session.user.id) || !current(latest.user?.id)) {
    throw createUnauthorizedApiError(path);
  }
  return {
    headers: { Authorization: `Bearer ${session.access_token}` },
    allowed: hasCurrentAiConsent(state.accountState) && hasCurrentAiConsent(latest.accountState)
      && state.accountState?.aiConsentUpdatedAt === latest.accountState?.aiConsentUpdatedAt,
  };
}

interface SubscriptionRequest {
  action: SubscriptionAction;
  source: SubscriptionSource;
  planType?: SubscriptionPlanType;
  transactionId?: string;
  productId?: string;
  originalTransactionId?: string;
}

interface SubscriptionResponse {
  success: boolean;
  plan: 'free' | 'plus';
  isPlus: boolean;
  expiresAt: string | null;
  verificationEnvironment?: 'production' | 'sandbox' | 'unknown';
}

interface StripeCheckoutResponse {
  success: boolean;
  checkoutUrl: string;
}

export async function callSubscriptionAPI(request: SubscriptionRequest, expectedUserId: string): Promise<SubscriptionResponse> {
  const session = await getSupabaseSession();
  if (!session?.access_token || session.user.id !== expectedUserId) throw createUnauthorizedApiError('/subscription');
  const headers = { Authorization: `Bearer ${session.access_token}` };
  return postJson<SubscriptionRequest, SubscriptionResponse>('/subscription', request, { headers });
}

export async function callStripePricesAPI() {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) throw createUnauthorizedApiError('/subscription');
  const request = { action: 'stripe_prices', source: 'stripe' } as const;
  type Price = { id: SubscriptionPlanType; currency: string; amount: number };
  return postJson<typeof request, { plans: Price[] }>('/subscription', request, { headers });
}

export async function callStripeCheckoutAPI(planType: SubscriptionPlanType): Promise<StripeCheckoutResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) {
    throw createUnauthorizedApiError('/subscription');
  }
  return postJson<
  {
    action: 'stripe_checkout';
    source: 'stripe';
    planType: SubscriptionPlanType;
    returnPath: '/upgrade';
  },
  StripeCheckoutResponse
  >('/subscription', {
    action: 'stripe_checkout',
    source: 'stripe',
    planType,
    returnPath: '/upgrade',
  }, { headers });
}

interface ActivateTrialResponse {
  success: boolean;
  alreadyUsed: boolean;
}

export interface ExtractProfileRequestMessage {
  id: string;
  content: string;
  timestamp: number;
  duration?: number;
  activityType?: string;
  isMood?: boolean;
}

interface ExtractProfileRequest {
  recentMessages: ExtractProfileRequestMessage[];
  lang?: 'zh' | 'en' | 'it';
}

interface ExtractProfileResponse {
  success: boolean;
  profile?: Partial<UserProfileV2>;
  skipped?: boolean;
  reason?: string;
}

export async function callActivateTrialAPI(): Promise<ActivateTrialResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) {
    throw createUnauthorizedApiError('/subscription');
  }
  return postJson<{ action: 'activate_trial' }, ActivateTrialResponse>(
    '/subscription',
    { action: 'activate_trial' },
    { headers },
  );
}

export async function callStripeFinalizeAPI(sessionId: string): Promise<SubscriptionResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) {
    throw createUnauthorizedApiError('/subscription');
  }
  return postJson<
  {
    action: 'stripe_finalize';
    source: 'stripe';
    sessionId: string;
  },
  SubscriptionResponse
  >('/subscription', {
    action: 'stripe_finalize',
    source: 'stripe',
    sessionId,
  }, { headers });
}

export async function callExtractProfileAPI(request: ExtractProfileRequest): Promise<ExtractProfileResponse> {
  return postAiJson<ExtractProfileRequest, ExtractProfileResponse>('/extract-profile', request);
}

/**
 * 调用 Annotation API
 */
export async function callAnnotationAPI(request: AnnotationRequest): Promise<AnnotationResponse> {
  const { aiMode, aiModeEnabled } = useAuthStore.getState().preferences;
  const resolvedAiMode = request.aiMode ?? (aiModeEnabled ? normalizeAiCompanionMode(aiMode) : undefined);
  logApiDebug('annotation.request', {
    eventType: request.eventType,
    aiModeEnabled,
    requestedAiMode: request.aiMode,
    resolvedAiMode: resolvedAiMode ?? 'off',
  });

  const response = await postAiJson<AnnotationRequest, AnnotationResponse>('/annotation', {
    ...request,
    aiMode: resolvedAiMode,
  });

  logApiDebug('annotation.response', {
    eventType: request.eventType,
    source: response.source ?? 'unknown',
  });

  return response;
}

// ── 日记生成三步流程 API ────────────────────────────────────────────────────────

interface ClassifyRequest {
  rawInput: string;
  lang?: 'zh' | 'en' | 'it';
  habits?: Array<{ id: string; name: string }>;
  goals?: Array<{ id: string; name: string }>;
}

interface ClassifyMatchedBottle {
  type: 'habit' | 'goal';
  id: string;
  stars: number;
}

type ClassifyKind = 'activity' | 'mood';

type ClassifyActivityType =
  | 'study'
  | 'work'
  | 'social'
  | 'life'
  | 'entertainment'
  | 'health';

type ClassifyMoodType =
  | 'happy'
  | 'calm'
  | 'focused'
  | 'satisfied'
  | 'tired'
  | 'anxious'
  | 'bored'
  | 'down';

interface ClassifyResponse {
  success: boolean;
  data: {
    kind: ClassifyKind;
    activity_type: ClassifyActivityType;
    mood_type: ClassifyMoodType | null;
    matched_bottle?: ClassifyMatchedBottle | null;
    confidence: number;
  };
}

interface DiaryRequest {
  mode?: 'full' | 'teaser';
  structuredData: string;
  rawInput?: string;
  date?: string;
  historyContext?: string;
  lang?: 'zh' | 'en' | 'it';
  userName?: string;
  aiMode?: AiCompanionMode;
}

interface DiaryResponse {
  success: boolean;
  content: string;
}

/**
 * 步骤1: 调用分类器 API - 将用户原始输入分类为结构化数据
 */
export async function callClassifierAPI(request: ClassifyRequest): Promise<ClassifyResponse> {
  return postAiJson<ClassifyRequest, ClassifyResponse>('/classify', request);
}

/**
 * 步骤3: 调用日记 API - 生成 AI 日记
 */
export async function callDiaryAPI(request: DiaryRequest): Promise<DiaryResponse> {
  const body = {
    ...request,
    aiMode: request.aiMode ?? getCurrentAiMode(),
  };
  return request.mode === 'teaser'
    ? postJson<DiaryRequest, DiaryResponse>('/diary', body)
    : postAiJson<DiaryRequest, DiaryResponse>('/diary', body);
}

interface MagicPenParseRequest {
  rawText: string;
  lang?: ApiLang;
  todayDateStr: string;
  currentHour: number;
  currentLocalDateTime?: string;
  timezoneOffsetMinutes?: number;
}

interface MagicPenParseSegment {
  text: string;
  sourceText: string;
  kind: 'activity' | 'mood' | 'todo_add' | 'activity_backfill';
  confidence: 'high' | 'medium' | 'low';
  timeRelation?: 'realtime' | 'future' | 'past' | 'unknown';
  durationMinutes?: number;
  startTime?: string;
  endTime?: string;
  timeSource?: 'exact' | 'period' | 'inferred' | 'missing';
  periodLabel?: string;
}

interface MagicPenParseResponse {
  success: boolean;
  data: {
    segments: MagicPenParseSegment[];
    unparsed: string[];
  };
  traceId?: string;
  parseStrategy?: 'direct_json' | 'wrapped_object' | 'fallback_failed';
  providerUsed?: 'deepseek' | 'none';
  failureCategory?: 'model_output_invalid' | 'provider_call_failed' | 'unknown';
  attempts?: Array<{
    provider: 'deepseek';
    reason: 'timeout' | 'http_error' | 'empty_content' | 'invalid_payload' | 'parse_failed' | 'low_quality' | 'exception';
    status?: number;
    elapsedMs: number;
  }>;
}

export async function callMagicPenParseAPI(
  request: MagicPenParseRequest,
): Promise<MagicPenParseResponse> {
  return postAiJson<MagicPenParseRequest, MagicPenParseResponse>('/magic-pen-parse', request);
}

async function getCurrentAccountHeaders() {
  const userId = useAuthStore.getState().user?.id;
  const revision = getStorageScopeRevision();
  if (!userId) return {};
  const headers = await getAuthHeaders(userId);
  if (getStorageScopeRevision() !== revision || useAuthStore.getState().user?.id !== userId) return {};
  return headers;
}

export async function callPlantGenerateAPI(request: PlantGenerateRequest): Promise<PlantGenerateResponse> {
  const { headers, allowed } = await aiRequestContext('/plant-generate');
  return postJson<PlantGenerateRequest, PlantGenerateResponse>('/plant-generate',
    { ...request, allowAi: allowed && request.allowAi !== false }, { headers });
}

export async function callPlantHistoryAPI(startDate: string, endDate: string): Promise<PlantHistoryResponse> {
  const headers = await getAuthHeaders();
  const params = new URLSearchParams({ startDate, endDate });
  return getJson<PlantHistoryResponse>(`/plant-history?${params.toString()}`, { headers });
}

export async function callPlantAssetTelemetryAPI(
  request: PlantAssetTelemetryRequest,
): Promise<PlantAssetTelemetryResponse> {
  const headers = await getCurrentAccountHeaders();
  if (!headers.Authorization) {
    return { success: false, skipped: true };
  }
  return postJson<PlantAssetTelemetryRequest, PlantAssetTelemetryResponse>('/live-input-telemetry', request, { headers });
}

export async function callLiveInputTelemetryIngestAPI(
  request: LiveInputTelemetryIngestRequest,
): Promise<LiveInputTelemetryIngestResponse> {
  const id = useAuthStore.getState().user?.id;
  const skip = { success: true, skipped: true };
  if (!inputMetricsAllowed(id)) return skip;
  const current = captureAccountSession(id);
  const revision = getStorageScopeRevision();
  const session = await getSupabaseSession();
  if (revision !== getStorageScopeRevision()) return skip;
  if (!session || session.user.id !== id || !current(useAuthStore.getState().user?.id) || !inputMetricsAllowed(id)) return skip;
  return postJson('/live-input-telemetry', { ...request, metricsOptIn: true },
    { headers: { Authorization: `Bearer ${session.access_token}` } });
}

export interface FeedbackRow {
  id: string;
  email: string | null;
  subject: string;
  issue_type: string;
  description: string;
  created_at: string;
}

export async function callFeedbackDashboardAPI(expectedUserId: string) {
  const session = await getSupabaseSession();
  const path = '/live-input-telemetry?module=feedback';
  if (!session?.access_token || session.user.id !== expectedUserId) throw createUnauthorizedApiError(path);
  const response = await getJson<{ rows: FeedbackRow[] }>(path, {
    headers: { Authorization: 'Bearer ' + session.access_token },
    cache: 'no-store',
  });
  return response.rows;
}

export async function callLiveInputTelemetryDashboardAPI(
  days = 7,
): Promise<LiveInputTelemetryDashboardResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) {
    throw createUnauthorizedApiError('/live-input-telemetry');
  }

  const params = new URLSearchParams({ days: String(days) });
  return getJson<LiveInputTelemetryDashboardResponse>(`/live-input-telemetry?${params.toString()}`, { headers });
}

interface ShortInsightRequest {
  kind: 'activity' | 'mood' | 'todo' | 'habit';
  summary: string;
  lang?: 'zh' | 'en' | 'it';
  aiMode?: AiCompanionMode;
}

interface ShortInsightResponse {
  insight: string;
}

/**
 * 调用 Short Insight API - 生成适合日记卡片展示的完整短句
 */
export async function callShortInsightAPI(request: ShortInsightRequest): Promise<string> {
  const { aiModeEnabled } = useAuthStore.getState().preferences;
  if (!aiModeEnabled && !request.aiMode) {
    return '';
  }

  try {
    const data = await postAiJson<ShortInsightRequest & { action: string }, ShortInsightResponse>('/diary', {
      ...request,
      action: 'insight',
      aiMode: request.aiMode ?? getCurrentAiMode(),
    });
    return data.insight || '';
  } catch {
    return '';
  }
}

function getCurrentAiMode(): AiCompanionMode | undefined {
  const { aiMode, aiModeEnabled } = useAuthStore.getState().preferences;
  if (!aiModeEnabled) {
    return undefined;
  }
  return normalizeAiCompanionMode(aiMode);
}

// ── User Analytics API ────────────────────────────────────────────────────────

export async function callUserAnalyticsDashboardAPI(days = 7): Promise<UserAnalyticsDashboardResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) throw createUnauthorizedApiError('/live-input-telemetry');
  const params = new URLSearchParams({ module: 'user_analytics', days: String(days) });
  return getJson<UserAnalyticsDashboardResponse>(`/live-input-telemetry?${params.toString()}`, { headers });
}

export async function callUserAnalyticsLookupAPI(query: string): Promise<UserAnalyticsLookupResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) throw createUnauthorizedApiError('/live-input-telemetry');
  const params = new URLSearchParams({ module: 'user_analytics', type: 'user_lookup', query });
  return getJson<UserAnalyticsLookupResponse>(`/live-input-telemetry?${params.toString()}`, { headers });
}

export async function callProfileSettingsTelemetryDashboardAPI(days = 7): Promise<ProfileSettingsTelemetryDashboardResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) throw createUnauthorizedApiError('/live-input-telemetry');
  const params = new URLSearchParams({ module: 'profile_settings', days: String(days) });
  return getJson<ProfileSettingsTelemetryDashboardResponse>(`/live-input-telemetry?${params.toString()}`, { headers });
}

// ── Delete Account API ────────────────────────────────────────────────────────

interface DeleteAccountRequest {
  authorizationCode?: string;
}

export async function callDeleteAccountAPI(
  origin: AccountScopeSnapshot,
  request: DeleteAccountRequest = {},
): Promise<void> {
  const path = '/delete-account';
  const current = captureAccountSession(origin.userId);
  if (!isAccountScopeCurrent(origin, useAuthStore.getState().user?.id)) throw createUnauthorizedApiError(path);
  const headers = await getAuthHeaders(origin.userId);
  if (!headers.Authorization || !current(useAuthStore.getState().user?.id) || !isAccountScopeCurrent(origin, useAuthStore.getState().user?.id)) {
    throw createUnauthorizedApiError(path);
  }
  await postJson(path, { ...request, expectedUserId: origin.userId }, { headers });
}

// ── Todo Decompose API ────────────────────────────────────────────────────────

export interface DecomposeStep {
  title: string;
  durationMinutes: number;
}

interface TodoDecomposeRequest {
  title: string;
  lang?: 'zh' | 'en' | 'it';
}

interface TodoDecomposeResponse {
  success: boolean;
  steps: DecomposeStep[];
  parseStatus?: 'ok' | 'parse_failed';
  model?: string;
  provider?: 'deepseek';
}

export interface TodoDecomposeResult {
  steps: DecomposeStep[];
  parseStatus: 'ok' | 'parse_failed';
  model: string;
  provider: 'deepseek';
}

/**
 * 调用 Todo 拆解 API - AI 将待办拆成 3-6 个子步骤
 */
export async function callTodoDecomposeAPI(title: string, lang: 'zh' | 'en' | 'it' = 'zh'): Promise<TodoDecomposeResult> {
  const data = await postAiJson<TodoDecomposeRequest, TodoDecomposeResponse>(
    '/todo-decompose',
    { title, lang },
  );
  return {
    steps: data.steps ?? [],
    parseStatus: data.parseStatus === 'parse_failed' ? 'parse_failed' : 'ok',
    model: (data.model || 'unknown').trim() || 'unknown',
    provider: 'deepseek',
  };
}
