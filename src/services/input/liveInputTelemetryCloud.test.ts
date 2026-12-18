// DOC-DEPS: LLM.md -> src/api/README.md
import { afterEach, expect, it, vi } from 'vitest';

const ingest = vi.hoisted(() => vi.fn().mockResolvedValue({ success: true }));
vi.mock('../../api/client', () => ({ callLiveInputTelemetryIngestAPI: ingest }));

import { emitLiveInputCorrectionTelemetry, emitMembershipClassificationTelemetry } from './liveInputTelemetryCloud';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  ingest.mockClear();
});

it('keeps the original text off the wire for membership classification and corrections', () => {
  vi.stubEnv('VITEST', '');
  vi.stubGlobal('window', { sessionStorage: { getItem: () => 'synthetic-session' } });
  const rawInput = ' synthetic journal statement ';
  emitMembershipClassificationTelemetry({
    inputLength: rawInput.trim().length, userPlan: 'plus', classificationPath: 'local_rule',
    aiCalled: false, aiResultKind: 'activity', bottleMatchSource: 'none',
  });
  emitLiveInputCorrectionTelemetry({ inputLength: rawInput.trim().length, fromKind: 'activity', toKind: 'mood' });

  expect(ingest).toHaveBeenCalledTimes(2);
  for (const [payload] of ingest.mock.calls) {
    expect(payload).toMatchObject({ inputLength: rawInput.trim().length });
    expect(payload).not.toHaveProperty('sessionId');
    expect(payload).not.toHaveProperty('rawInput');
    expect(JSON.stringify(payload)).not.toContain(rawInput.trim());
  }
});
