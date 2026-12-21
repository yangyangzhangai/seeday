// DOC-DEPS: src/api/README.md -> src/features/chat/README.md
import { callLiveInputTelemetryIngestAPI } from '../../api/client';
import type { RecordInputClassification } from './types';
import type { LiveInputTelemetryCorrectionKind } from './liveInputTelemetryApi';

export function emitLiveInputClassificationTelemetry(inputLength: number, data: RecordInputClassification) {
  void callLiveInputTelemetryIngestAPI({
    eventType: 'classification', inputLength, kind: data.kind,
    internalKind: data.internalKind, confidence: data.confidence,
  }).catch(() => {});
}

export function emitLiveInputCorrectionTelemetry(params: {
  inputLength: number;
  fromKind: LiveInputTelemetryCorrectionKind;
  toKind: LiveInputTelemetryCorrectionKind;
}) {
  void callLiveInputTelemetryIngestAPI({ eventType: 'correction', ...params }).catch(() => {});
}

export function emitMembershipClassificationTelemetry(params: {
  inputLength: number;
  userPlan: 'free' | 'plus';
  classificationPath: 'local_rule' | 'ai' | 'ai_fallback_local';
  aiCalled: boolean;
  aiResultKind: 'activity' | 'mood' | 'unknown';
  bottleMatchSource: 'todo_link' | 'keyword' | 'ai' | 'none';
}) {
  void callLiveInputTelemetryIngestAPI({
    eventType: 'classification',
    inputLength: params.inputLength,
    kind: params.aiResultKind === 'mood' ? 'mood' : 'activity',
    internalKind: 'new_activity',
    confidence: params.classificationPath === 'ai' ? 'high' : 'low',
    reasons: ['membership_classification', 'user_plan:' + params.userPlan,
      'classification_path:' + params.classificationPath, 'ai_called:' + params.aiCalled,
      'ai_result_kind:' + params.aiResultKind, 'bottle_match_source:' + params.bottleMatchSource],
  }).catch(() => {});
}
