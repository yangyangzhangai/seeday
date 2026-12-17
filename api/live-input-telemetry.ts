import type { VercelRequest, VercelResponse } from '@vercel/node';
import { applyCors, handlePreflight, jsonError, requireMethod } from '../src/server/http.js';
import { isLiveInputAdminUser, requireSupabaseRequestAuth } from '../src/server/supabase-request-auth.js';
import { handleLiveInputDashboard } from '../src/server/live-input-dashboard-handler.js';
import { handleProfileSettingsTelemetryDashboard } from '../src/server/profile-settings-telemetry-handler.js';
import { handleUserAnalyticsDashboard } from '../src/server/user-analytics-handler.js';
import type { LiveInputTelemetryIngestRequest } from '../src/services/input/liveInputTelemetryApi.js';
import type { PlantAssetTelemetryRequest } from '../src/types/plant.js';

function normalizeReasons(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return Array.from(
    new Set(
      raw
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(code => /^(membership_classification|user_plan:(free|plus)|classification_path:(local_rule|ai|ai_fallback_local)|ai_called:(true|false)|ai_result_kind:(activity|mood|unknown)|bottle_match_source:(todo_link|keyword|ai|none))$/.test(code)),
    ),
  ).slice(0, 32);
}

function normalizeOptionalString(raw: unknown, maxLength = 200): string | null {
  if (typeof raw !== 'string') {
    return null;
  }

  const value = raw.trim();
  if (!value) {
    return null;
  }

  return value.slice(0, maxLength);
}

function normalizeInputLength(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw);
  }

  return 0;
}

function normalizeFallbackLevel(raw: unknown): 1 | 2 | 3 | 4 | null {
  if (raw === 1 || raw === 2 || raw === 3 || raw === 4) {
    return raw;
  }
  return null;
}

function handleHolidayCheckGet(req: VercelRequest, res: VercelResponse): void {
  const date = typeof req.query.date === 'string' ? req.query.date : '';
  if (!date) {
    jsonError(res, 400, 'missing date');
    return;
  }
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun, 6=Sat
  res.status(200).json({ isFreeDay: day === 0 || day === 6 });
}

function shouldHandlePlantAssetTelemetry(payload: {
  eventType?: unknown;
  requestedPlantId?: unknown;
  resolvedAssetUrl?: unknown;
  rootType?: unknown;
  plantStage?: unknown;
  fallbackLevel?: unknown;
}): boolean {
  if (payload.eventType === 'plant_asset') return true;
  // Backward compatibility: old client payload has no eventType and posts only plant asset fields.
  return (
    payload.eventType == null
    && typeof payload.requestedPlantId !== 'undefined'
    && typeof payload.resolvedAssetUrl !== 'undefined'
    && typeof payload.rootType !== 'undefined'
    && typeof payload.plantStage !== 'undefined'
    && typeof payload.fallbackLevel !== 'undefined'
  );
}

async function handleFeedbackDashboard(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  const auth = await requireSupabaseRequestAuth(req, res);
  if (!auth) return;
  if (!isLiveInputAdminUser(auth.user)) return jsonError(res, 403, 'Forbidden');
  if (!auth.adminClient) return jsonError(res, 503, 'feedback_unavailable');
  try {
    const { data, error } = await auth.adminClient.from('user_feedback')
      .select('id, email, subject, issue_type, description, created_at')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) return jsonError(res, 503, 'feedback_unavailable');
    res.status(200).json({ rows: data ?? [] });
  } catch {
    jsonError(res, 503, 'feedback_unavailable');
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  applyCors(res, ['GET', 'POST']);

  if (handlePreflight(req, res)) return;
  if (req.method === 'GET') {
    if (req.query.module === 'feedback') return handleFeedbackDashboard(req, res);
    if (req.query.module === 'holiday_check') {
      handleHolidayCheckGet(req, res);
      return;
    }
    if (req.query.module === 'user_analytics') {
      await handleUserAnalyticsDashboard(req, res);
      return;
    }
    if (req.query.module === 'profile_settings') {
      await handleProfileSettingsTelemetryDashboard(req, res);
      return;
    }
    await handleLiveInputDashboard(req, res);
    return;
  }
  if (!requireMethod(req, res, 'POST')) return;

  const auth = await requireSupabaseRequestAuth(req, res);
  if (!auth) {
    return;
  }

  const payload = (req.body ?? {}) as Partial<LiveInputTelemetryIngestRequest & PlantAssetTelemetryRequest> & {
    eventType?: string;
    metricsOptIn?: boolean;
  };
  const client = auth.adminClient ?? auth.userClient;

  if (shouldHandlePlantAssetTelemetry(payload)) {
    const requestedPlantId = normalizeOptionalString(payload.requestedPlantId, 128);
    const resolvedAssetUrl = normalizeOptionalString(payload.resolvedAssetUrl, 256);
    const rootType = normalizeOptionalString(payload.rootType, 16);
    const plantStage = normalizeOptionalString(payload.plantStage, 16);
    const lang = normalizeOptionalString(payload.lang, 16);
    const fallbackLevel = normalizeFallbackLevel(payload.fallbackLevel);

    if (!requestedPlantId || !resolvedAssetUrl || !rootType || !plantStage || !fallbackLevel) {
      jsonError(res, 400, 'Missing required plant asset telemetry fields');
      return;
    }

    const row = {
      user_id: auth.user.id,
      requested_plant_id: requestedPlantId,
      resolved_asset_url: resolvedAssetUrl,
      fallback_level: fallbackLevel,
      root_type: rootType,
      plant_stage: plantStage,
      lang,
    };

    const { data, error } = await client
      .from('plant_asset_events')
      .insert(row)
      .select('id')
      .single();

    if (error) {
      if (error.message?.toLowerCase().includes('relation') && error.message?.includes('plant_asset_events')) {
        res.status(200).json({ success: false, skipped: true });
        return;
      }
      jsonError(res, 500, 'Failed to persist plant asset telemetry');
      return;
    }

    res.status(200).json({ success: true, id: data?.id });
    return;
  }

  if (payload.metricsOptIn !== true) {
    res.status(200).json({ success: true, skipped: true });
    return;
  }
  if (payload.eventType === 'classification') {
    if (!['activity','mood'].includes(payload.kind ?? '') ||
        !['new_activity','standalone_mood','mood_about_last_activity'].includes(payload.internalKind ?? '') ||
        !['low','medium','high'].includes(payload.confidence ?? '')) {
      jsonError(res, 400, 'Missing classification fields');
      return;
    }

    const row = {
      user_id: auth.user.id,
      event_type: 'classification',
      input_length: normalizeInputLength(payload.inputLength),
      kind: payload.kind,
      internal_kind: payload.internalKind,
      confidence: payload.confidence,
      reasons: normalizeReasons(payload.reasons),
    };

    const { data, error } = await client
      .from('live_input_events')
      .insert(row)
      .select('id')
      .single();

    if (error) {
      jsonError(res, 500, 'Failed to persist live input telemetry');
      return;
    }

    res.status(200).json({ success: true, id: data?.id });
    return;
  }

  if (payload.eventType === 'correction') {
    if (![payload.fromKind, payload.toKind].every(kind => kind === 'activity' || kind === 'mood')) {
      jsonError(res, 400, 'Missing correction fields');
      return;
    }

    const row = {
      user_id: auth.user.id,
      event_type: 'correction',
      input_length: normalizeInputLength(payload.inputLength),
      from_kind: payload.fromKind,
      to_kind: payload.toKind,
    };

    const { data, error } = await client
      .from('live_input_events')
      .insert(row)
      .select('id')
      .single();

    if (error) {
      jsonError(res, 500, 'Failed to persist live input telemetry');
      return;
    }

    res.status(200).json({ success: true, id: data?.id });
    return;
  }

  jsonError(res, 400, 'Unsupported eventType');
}
